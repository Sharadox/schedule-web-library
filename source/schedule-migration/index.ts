import { auditMigration } from "@sharadox/database-web-library/audit-migration";
import { checkIdentifier } from "@sharadox/database-web-library/identifier";
import type { Migration } from "@sharadox/database-web-library/migration/type";
import type {
  ScheduleMigrationOptions,
  ScheduleOutsideReference,
} from "@sharadox/schedule-web-library/schedule-migration/type";

/** The table that records which schedule migrations a database has applied, in the schedule's schema. */
export const SCHEDULE_MIGRATION_TABLE = "schedule_migration";

/** Every table the schedule migrations make (besides the migration records). */
export const SCHEDULE_TABLES = [
  "team",
  "team_member",
  "vehicle",
  "vehicle_retired",
  "appointment",
  "appointment_team",
  "appointment_person",
  "appointment_vehicle",
  "appointment_tentative",
  "appointment_slot",
  "appointment_slot_chosen",
  "appointment_confirmed",
  "appointment_canceled",
  "appointment_done",
  "absence",
] as const;

/**
 * The columns naming another library's things by id, without a foreign key, so this library depends on no other
 * domain library: an application composing them (the platform's link migrations) adds the keys, `RESTRICT` for an
 * appointment's address (the address can't go while a visit points at it).
 */
export const SCHEDULE_OUTSIDE_REFERENCES: readonly ScheduleOutsideReference[] = [
  { table: "appointment", column: "address_id", references: "address" },
];

/** An id column, the same in every table. */
const ID = "id uuid primary key default uuidv7() check (uuid_extract_version(id) = 7)";

/** A text a person typed, trimmed, from 1 to `maximum` characters. */
const typed = (column: string, maximum: number) =>
  `${column} text not null check (${column} = btrim(${column}) and char_length(${column}) between 1 and ${maximum})`;

/** A time span: an end after its start, at most a week later. */
const span = (name: string) =>
  `starts_at timestamptz not null, ends_at timestamptz not null,
        constraint ${name} check (ends_at > starts_at and ends_at - starts_at <= interval '7 days')`;

/** A presence table holding only the appointment it marks (a state's fact). */
const mark = (table: string, extra = "") => `
      create table ${table} (
        ${ID},
        appointment_id uuid not null unique references appointment (id) on delete cascade${extra}
      );
      select audit_columns('${table}');`;

/** The first migration: every table, check and function of the schedule. */
function scheduleMigration(schema: string, accountTable: string, actorTable: string): string {
  return `
      create schema if not exists ${schema};
      ${auditMigration({ schema, actorTable })}

      -- Teams (fitters, drivers): a configuration row with its identifier, and its members.
      create table team (
        ${ID},
        identifier text not null constraint team_identifier_check check (identifier ~ '^[a-z0-9]+(-[a-z0-9]+)*$')
      );
      create unique index team_identifier_key on team (lower(identifier));
      select audit_columns('team');
      create table team_member (
        ${ID},
        team_id uuid not null references team (id) on delete cascade,
        account_id uuid not null references ${accountTable} (id) on delete cascade,
        constraint team_member_key unique (team_id, account_id)
      );
      create index team_member_account on team_member (account_id);
      select audit_columns('team_member');

      -- Vehicles: the company's own names and plates; one that leaves the fleet is retired, its history kept.
      create table vehicle (
        ${ID},
        ${typed("name", 100)},
        plate text not null constraint vehicle_plate_check check (plate ~ '^[A-Z0-9][A-Z0-9 -]{0,18}[A-Z0-9]$'),
        constraint vehicle_plate_key unique (plate)
      );
      select audit_columns('vehicle');
      create table vehicle_retired (${ID}, vehicle_id uuid not null unique references vehicle (id) on delete cascade);
      select audit_columns('vehicle_retired');

      -- An appointment: a visit at an address (party-web-library's, keyed by the application), at a time, booking
      -- teams, people and vehicles.
      create table appointment (${ID}, ${span("appointment_time_check")}, address_id uuid not null);
      create index appointment_time on appointment using gist (tstzrange(starts_at, ends_at));
      create index appointment_address on appointment (address_id);
      select audit_columns('appointment');
      create table appointment_team (
        ${ID},
        appointment_id uuid not null references appointment (id) on delete cascade,
        team_id uuid not null references team (id) on delete restrict,
        constraint appointment_team_key unique (appointment_id, team_id)
      );
      create index appointment_team_team on appointment_team (team_id);
      select audit_columns('appointment_team');
      create table appointment_person (
        ${ID},
        appointment_id uuid not null references appointment (id) on delete cascade,
        account_id uuid not null references ${accountTable} (id) on delete cascade,
        constraint appointment_person_key unique (appointment_id, account_id)
      );
      create index appointment_person_account on appointment_person (account_id);
      select audit_columns('appointment_person');
      create table appointment_vehicle (
        ${ID},
        appointment_id uuid not null references appointment (id) on delete cascade,
        vehicle_id uuid not null references vehicle (id) on delete restrict,
        constraint appointment_vehicle_key unique (appointment_id, vehicle_id)
      );
      create index appointment_vehicle_vehicle on appointment_vehicle (vehicle_id);
      select audit_columns('appointment_vehicle');

      -- Its life: slots offered (tentative), one chosen or a time set, confirmed, done, or canceled.
      ${mark("appointment_tentative")}
      create table appointment_slot (
        ${ID},
        appointment_id uuid not null references appointment (id) on delete cascade,
        ${span("appointment_slot_span_check")},
        constraint appointment_slot_time_key unique (appointment_id, starts_at),
        constraint appointment_slot_appointment_key unique (id, appointment_id)
      );
      select audit_columns('appointment_slot');
      create table appointment_slot_chosen (
        ${ID},
        appointment_slot_id uuid not null unique,
        appointment_id uuid not null unique,
        constraint appointment_slot_chosen_slot_fkey foreign key (appointment_slot_id, appointment_id)
          references appointment_slot (id, appointment_id) on delete cascade
      );
      select audit_columns('appointment_slot_chosen');
      ${mark("appointment_confirmed")}
      ${mark("appointment_canceled", `,\n        ${typed("reason_text", 2000)}`)}
      ${mark("appointment_done")}

      -- Holidays and leave, whole days in the company's time zone.
      create table absence (
        ${ID},
        account_id uuid not null references ${accountTable} (id) on delete cascade,
        starts_on date not null,
        ends_on date not null,
        constraint absence_day_check check (ends_on >= starts_on)
      );
      create index absence_account on absence (account_id, starts_on);
      select audit_columns('absence');

      -- Slots are offered only while the appointment waits for a choice.
      create function appointment_slot_offer_check() returns trigger
      language plpgsql set search_path = ${schema} as $$
      begin
        if not exists (select 1 from appointment_tentative where appointment_id = new.appointment_id) then
          raise exception 'slots are offered only while an appointment is tentative' using errcode = '23514';
        end if;
        return new;
      end $$;
      create trigger appointment_slot_offer_check before insert on appointment_slot
        for each row execute function appointment_slot_offer_check();

      -- Choosing a slot copies its time onto the appointment and ends the tentative state.
      create function appointment_slot_choose() returns trigger
      language plpgsql set search_path = ${schema} as $$
      begin
        if not exists (select 1 from appointment_tentative where appointment_id = new.appointment_id) then
          raise exception 'a slot is chosen only while its appointment is tentative' using errcode = '23514';
        end if;
        update appointment set starts_at = slot.starts_at, ends_at = slot.ends_at
          from appointment_slot slot where slot.id = new.appointment_slot_id and appointment.id = new.appointment_id;
        delete from appointment_tentative where appointment_id = new.appointment_id;
        return null;
      end $$;
      create trigger appointment_slot_choose after insert on appointment_slot_chosen
        for each row execute function appointment_slot_choose();

      -- The facts must make a state: tentative (with slots) or not, confirmed only when not tentative, done only once
      -- confirmed and never with canceled. Checked at commit, so a state changes in one transaction.
      create function appointment_state_check() returns trigger
      language plpgsql set search_path = ${schema} as $$
      declare
        target uuid;
        tentative boolean;
      begin
        if tg_table_name = 'appointment' then target := new.id;
        elsif tg_op = 'DELETE' then target := old.appointment_id;
        else target := new.appointment_id; end if;
        if not exists (select 1 from appointment where id = target) then return null; end if;
        tentative := exists (select 1 from appointment_tentative where appointment_id = target);
        if tentative and exists (select 1 from appointment_confirmed where appointment_id = target) then
          raise exception 'a tentative appointment isn''t confirmed' using errcode = '23514';
        end if;
        if tentative and not exists (select 1 from appointment_slot where appointment_id = target) then
          raise exception 'a tentative appointment has offered slots' using errcode = '23514';
        end if;
        if exists (select 1 from appointment_done where appointment_id = target)
          and (not exists (select 1 from appointment_confirmed where appointment_id = target)
            or exists (select 1 from appointment_canceled where appointment_id = target)) then
          raise exception 'an appointment is done only once confirmed, and never once canceled' using errcode = '23514';
        end if;
        return null;
      end $$;
      create constraint trigger appointment_state_check after insert on appointment
        deferrable initially deferred for each row execute function appointment_state_check();
      ${[
        "appointment_tentative",
        "appointment_slot",
        "appointment_confirmed",
        "appointment_canceled",
        "appointment_done",
      ]
        .map(
          (table) => `
      create constraint trigger appointment_state_check after insert or update or delete on ${table}
        deferrable initially deferred for each row execute function appointment_state_check();`,
        )
        .join("")}

      -- A booked appointment: neither waiting for a choice nor canceled.
      create function appointment_booked(target uuid) returns boolean
      language sql stable set search_path = ${schema} as $$
        select not exists (select 1 from appointment_tentative where appointment_id = target)
          and not exists (select 1 from appointment_canceled where appointment_id = target)
      $$;
      -- The people an appointment books: those named, and the members of its teams.
      create function appointment_people(target uuid) returns table (account_id uuid)
      language sql stable set search_path = ${schema} as $$
        select account_id from appointment_person where appointment_id = target
        union select member.account_id from appointment_team booked
          join team_member member on member.team_id = booked.team_id where booked.appointment_id = target
      $$;

      -- Two booked appointments never overlap on a team, a person or a vehicle (back to back is fine). Checked at
      -- commit, so an appointment and its links are written in one transaction.
      create function appointment_overlap_check() returns trigger
      language plpgsql set search_path = ${schema} as $$
      declare target uuid;
      begin
        if tg_table_name = 'appointment' then target := new.id;
        elsif tg_op = 'DELETE' then target := old.appointment_id;
        else target := new.appointment_id; end if;
        if not exists (select 1 from appointment where id = target) or not appointment_booked(target) then
          return null;
        end if;
        if exists (
          select 1 from appointment mine
            join appointment other on other.id <> mine.id
              and tstzrange(other.starts_at, other.ends_at) && tstzrange(mine.starts_at, mine.ends_at)
          where mine.id = target and appointment_booked(other.id) and (
            exists (select 1 from appointment_team one join appointment_team two using (team_id)
              where one.appointment_id = mine.id and two.appointment_id = other.id)
            or exists (select 1 from appointment_vehicle one join appointment_vehicle two using (vehicle_id)
              where one.appointment_id = mine.id and two.appointment_id = other.id)
            or exists (select 1 from appointment_people(mine.id) one join appointment_people(other.id) two using (account_id))
          )
        ) then
          raise exception 'appointment overlaps another on a team, a person or a vehicle' using errcode = '23P01';
        end if;
        return null;
      end $$;
      create constraint trigger appointment_overlap_check after insert or update on appointment
        deferrable initially deferred for each row execute function appointment_overlap_check();
      ${["appointment_team", "appointment_person", "appointment_vehicle"]
        .map(
          (table) => `
      create constraint trigger appointment_overlap_check after insert or update on ${table}
        deferrable initially deferred for each row execute function appointment_overlap_check();`,
        )
        .join("")}
      ${["appointment_tentative", "appointment_canceled"]
        .map(
          (table) => `
      create constraint trigger appointment_overlap_check after delete on ${table}
        deferrable initially deferred for each row execute function appointment_overlap_check();`,
        )
        .join("")}
`;
}

/**
 * schedule-web-library's migrations, forward only, for `migrate` (or `migrateSchedule`, which runs them in the right
 * schema): the schedule's tables in `schema` (`platform` unless told), team members, appointment people and absences
 * referencing `accountTable` (`account.account`), and the audit columns `actorTable` (`account.application_account`),
 * with the actor setting `<schema>.actor`. The same options must be given every time, or the migrations read as
 * changed.
 *
 * @example
 * await migrate(database, createScheduleMigrations(), { table: SCHEDULE_MIGRATION_TABLE });
 */
export function createScheduleMigrations({
  schema = "platform",
  accountTable = "account.account",
  actorTable = "account.application_account",
}: ScheduleMigrationOptions = {}): Migration[] {
  checkIdentifier(schema, "schema");
  checkIdentifier(accountTable, "table", { qualified: true });
  return [{ name: "0001-schedule", sql: scheduleMigration(schema, accountTable, actorTable) }];
}
