import { sql, type Kysely } from "kysely";
import type { ScheduleDatabase } from "@sharadox/schedule-web-library/schedule-database/type";
import type { AppointmentFilter } from "@sharadox/schedule-web-library/appointment-select/type";
import type { Appointment, AppointmentState } from "@sharadox/schedule-web-library/schedule/type";

interface AppointmentRow {
  id: string;
  starts_at: Date;
  ends_at: Date;
  address_id: string;
  created_at: Date;
  state: AppointmentState;
  team_ids: string[];
  account_ids: string[];
  vehicle_ids: string[];
  slots: { id: string; startsAt: string; endsAt: string; chosen: boolean }[];
  canceled_reason: string | null;
  confirmed_at: Date | null;
  done_at: Date | null;
  canceled_at: Date | null;
  sequence: number;
}

/** A list of uuids as a Postgres array parameter. */
const uuids = (values: readonly string[]) => sql`${`{${values.join(",")}}`}::uuid[]`;

/**
 * Reads appointments with their state, what they book, their slots and their facts' times, by start: each filter
 * given narrows the list (resources match any of those given; a person matches when named or in a booked team).
 *
 * @example
 * const [appointment] = await selectAppointments(database, { ids: [appointmentId] });
 */
export async function selectAppointments(
  database: Kysely<ScheduleDatabase>,
  { ids, from, to, teamIds, accountIds, vehicleIds, states }: AppointmentFilter = {},
): Promise<Appointment[]> {
  const conditions = [sql`true`];
  if (ids) conditions.push(sql`appointment.id = any(${uuids(ids)})`);
  if (from) conditions.push(sql`appointment.ends_at > ${from}`);
  if (to) conditions.push(sql`appointment.starts_at < ${to}`);
  if (teamIds) {
    conditions.push(sql`exists (select 1 from appointment_team booked
      where booked.appointment_id = appointment.id and booked.team_id = any(${uuids(teamIds)}))`);
  }
  if (accountIds) {
    conditions.push(sql`exists (select 1 from appointment_people(appointment.id) people
      where people.account_id = any(${uuids(accountIds)}))`);
  }
  if (vehicleIds) {
    conditions.push(sql`exists (select 1 from appointment_vehicle booked
      where booked.appointment_id = appointment.id and booked.vehicle_id = any(${uuids(vehicleIds)}))`);
  }
  if (states) conditions.push(sql`state = any(${`{${states.join(",")}}`}::text[])`);
  const { rows } = await sql<AppointmentRow>`
    select * from (
      select appointment.id, appointment.starts_at, appointment.ends_at, appointment.address_id, appointment.created_at,
        case
          when canceled.id is not null then 'canceled'
          when done.id is not null then 'done'
          when tentative.id is not null then 'tentative'
          when confirmed.id is not null then 'confirmed'
          else 'planned'
        end as state,
        coalesce((select jsonb_agg(team_id order by team_id) from appointment_team
          where appointment_id = appointment.id), '[]'::jsonb) as team_ids,
        coalesce((select jsonb_agg(account_id order by account_id) from appointment_person
          where appointment_id = appointment.id), '[]'::jsonb) as account_ids,
        coalesce((select jsonb_agg(vehicle_id order by vehicle_id) from appointment_vehicle
          where appointment_id = appointment.id), '[]'::jsonb) as vehicle_ids,
        coalesce((select jsonb_agg(jsonb_build_object('id', slot.id, 'startsAt', slot.starts_at, 'endsAt', slot.ends_at,
            'chosen', exists (select 1 from appointment_slot_chosen chosen where chosen.appointment_slot_id = slot.id))
            order by slot.starts_at)
          from appointment_slot slot where slot.appointment_id = appointment.id), '[]'::jsonb) as slots,
        canceled.reason_text as canceled_reason,
        confirmed.created_at as confirmed_at,
        done.created_at as done_at,
        canceled.created_at as canceled_at,
        floor(extract(epoch from greatest(appointment.last_updated_at, confirmed.created_at, canceled.created_at,
          done.created_at, tentative.created_at, appointment.created_at)) - extract(epoch from appointment.created_at))::integer
          as sequence
      from appointment
        left join appointment_tentative tentative on tentative.appointment_id = appointment.id
        left join appointment_confirmed confirmed on confirmed.appointment_id = appointment.id
        left join appointment_done done on done.appointment_id = appointment.id
        left join appointment_canceled canceled on canceled.appointment_id = appointment.id
    ) appointment
    where ${sql.join(conditions, sql` and `)}
    order by appointment.starts_at, appointment.id`.execute(database);
  return rows.map((row) => ({
    id: row.id,
    state: row.state,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    addressId: row.address_id,
    teamIds: row.team_ids,
    accountIds: row.account_ids,
    vehicleIds: row.vehicle_ids,
    slots: row.slots.map((slot) => ({
      id: slot.id,
      startsAt: new Date(slot.startsAt),
      endsAt: new Date(slot.endsAt),
      chosen: slot.chosen,
    })),
    canceledReason: row.canceled_reason,
    createdAt: row.created_at,
    confirmedAt: row.confirmed_at,
    doneAt: row.done_at,
    canceledAt: row.canceled_at,
    sequence: row.sequence,
  }));
}
