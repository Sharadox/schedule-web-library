import { sql, type Kysely } from "kysely";
import { zonedParts } from "@sharadox/time-web-library/zoned-time";
import { isWithinWorkingHours } from "@sharadox/schedule-web-library/working-hours";
import type { ConflictRequest } from "@sharadox/schedule-web-library/conflict-find/type";
import type { ScheduleDatabase } from "@sharadox/schedule-web-library/schedule-database/type";
import type { Conflict, ScheduleConfiguration } from "@sharadox/schedule-web-library/schedule/type";

const NOBODY = "00000000-0000-0000-0000-000000000000";

/** A list of uuids as a Postgres array parameter. */
const uuids = (values: readonly string[] = []) => sql`${`{${values.join(",")}}`}::uuid[]`;

/**
 * What stands in the way of a time for some teams, people and vehicles: another booked appointment (neither tentative
 * nor canceled) overlapping it on a team, a person (named, or a member of a team on either side) or a vehicle; an
 * absence of anyone it books on any of its days (in the company's time zone); a retired vehicle; and, unless
 * `workingHours` is false, a time outside the working hours. Back-to-back times don't conflict. Empty when the time
 * is free.
 *
 * @example
 * const conflicts = await findConflicts(database, { startsAt, endsAt, teamIds: [fitters], vehicleIds: [van] }, configuration);
 */
export async function findConflicts(
  database: Kysely<ScheduleDatabase>,
  {
    startsAt,
    endsAt,
    teamIds = [],
    accountIds = [],
    vehicleIds = [],
    exceptAppointmentId = NOBODY,
    workingHours = true,
  }: ConflictRequest,
  configuration: ScheduleConfiguration,
): Promise<Conflict[]> {
  const firstDay = zonedParts(startsAt, configuration.timeZone).date;
  const lastDay = zonedParts(new Date(endsAt.getTime() - 1), configuration.timeZone).date;
  const { rows } = await sql<{ kind: Conflict["kind"]; thing_id: string; other_id: string }>`
    with other as (
      select id from appointment
      where tstzrange(starts_at, ends_at) && tstzrange(${startsAt}, ${endsAt})
        and id <> ${exceptAppointmentId}::uuid and appointment_booked(id)
    ),
    wanted as (
      select unnest(${uuids(accountIds)}) as account_id
      union select account_id from team_member where team_id = any(${uuids(teamIds)})
    )
    select 'team' as kind, team_id as thing_id, appointment_id as other_id, 1 as rank from appointment_team
      where appointment_id in (select id from other) and team_id = any(${uuids(teamIds)})
    union all
    select distinct 'person', people.account_id, other.id, 2 from other
      cross join lateral appointment_people(other.id) people
      where people.account_id in (select account_id from wanted)
    union all
    select 'vehicle', vehicle_id, appointment_id, 3 from appointment_vehicle
      where appointment_id in (select id from other) and vehicle_id = any(${uuids(vehicleIds)})
    union all
    select 'absence', account_id, id, 4 from absence
      where account_id in (select account_id from wanted) and starts_on <= ${lastDay}::date and ends_on >= ${firstDay}::date
    union all
    select 'vehicle-retired', vehicle_id, vehicle_id, 5 from vehicle_retired where vehicle_id = any(${uuids(vehicleIds)})
    order by rank, thing_id, other_id`.execute(database);
  const conflicts = rows.map((row): Conflict => {
    if (row.kind === "team") return { kind: "team", teamId: row.thing_id, appointmentId: row.other_id };
    if (row.kind === "person") return { kind: "person", accountId: row.thing_id, appointmentId: row.other_id };
    if (row.kind === "vehicle") return { kind: "vehicle", vehicleId: row.thing_id, appointmentId: row.other_id };
    if (row.kind === "absence") return { kind: "absence", accountId: row.thing_id, absenceId: row.other_id };
    return { kind: "vehicle-retired", vehicleId: row.thing_id };
  });
  if (workingHours && !isWithinWorkingHours({ startsAt, endsAt }, configuration))
    conflicts.push({ kind: "working-hours" });
  return conflicts;
}
