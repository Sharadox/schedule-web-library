import { sql, type Kysely } from "kysely";
import { addDays } from "@sharadox/interface-web-library/calendar-date";
import { zonedParts, zonedTime } from "@sharadox/time-web-library/zoned-time";
import { ScheduleRefusal } from "@sharadox/schedule-web-library/schedule-refusal";
import { workingDay } from "@sharadox/schedule-web-library/working-hours";
import type { SlotRequest } from "@sharadox/schedule-web-library/slot-suggest/type";
import type { ScheduleDatabase } from "@sharadox/schedule-web-library/schedule-database/type";
import type { ScheduleOptions, TimeSpan } from "@sharadox/schedule-web-library/schedule/type";

const MINUTE = 60_000;
const NOBODY = "00000000-0000-0000-0000-000000000000";

/** A list of uuids as a Postgres array parameter. */
const uuids = (values: readonly string[] = []) => sql`${`{${values.join(",")}}`}::uuid[]`;

/** `hh:mm` of minutes since midnight. */
const clock = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

/**
 * The next free slots for some teams, people and vehicles, to offer a client (`offerAppointmentSlots`): on workdays,
 * stepping the wall clock by `slotMinutes` from the start of the working hours (the clocks' changes included), each
 * ending by their end, starting after now, overlapping no booked appointment of what they book, on no day of anyone's
 * absence. None when a vehicle is retired. Refusal: `time-invalid` (a duration or a number of days that isn't one).
 *
 * @example
 * const slots = await suggestSlots(database, { teamIds: [fitters], vehicleIds: [van] }, { configuration });
 */
export async function suggestSlots(
  database: Kysely<ScheduleDatabase>,
  {
    teamIds = [],
    accountIds = [],
    vehicleIds = [],
    durationMinutes,
    count,
    from,
    days = 60,
    exceptAppointmentId = NOBODY,
  }: SlotRequest,
  { configuration, now = () => new Date() }: ScheduleOptions,
): Promise<TimeSpan[]> {
  const duration = durationMinutes ?? configuration.slotMinutes;
  const wanted = count ?? configuration.slotsOffered;
  if (!(
    Number.isInteger(duration) &&
    duration > 0 &&
    duration <= 7 * 24 * 60 &&
    Number.isInteger(days) &&
    days > 0 &&
    days <= 366
  )) {
    throw new ScheduleRefusal("time-invalid");
  }
  const start = new Date(Math.max(now().getTime(), from?.getTime() ?? 0));
  const firstDay = zonedParts(start, configuration.timeZone).date;
  const lastDay = addDays(firstDay, days - 1);
  const { rows } = await sql<{
    kind: "booked" | "absent" | "retired";
    starts: Date | null;
    ends: Date | null;
    first_day: string | null;
    last_day: string | null;
  }>`
    with wanted as (
      select unnest(${uuids(accountIds)}) as account_id
      union select account_id from team_member where team_id = any(${uuids(teamIds)})
    )
    select 'booked' as kind, appointment.starts_at as starts, appointment.ends_at as ends, null as first_day, null as last_day
      from appointment
      where appointment.ends_at > ${start} and appointment.starts_at < ${zonedTime(addDays(lastDay, 1), "00:00", configuration.timeZone)}
        and appointment.id <> ${exceptAppointmentId}::uuid and appointment_booked(appointment.id)
        and (exists (select 1 from appointment_team booked where booked.appointment_id = appointment.id and booked.team_id = any(${uuids(teamIds)}))
          or exists (select 1 from appointment_vehicle booked where booked.appointment_id = appointment.id and booked.vehicle_id = any(${uuids(vehicleIds)}))
          or exists (select 1 from appointment_people(appointment.id) people where people.account_id in (select account_id from wanted)))
    union all
    select 'absent', null, null, to_char(starts_on, 'YYYY-MM-DD'), to_char(ends_on, 'YYYY-MM-DD') from absence
      where account_id in (select account_id from wanted) and ends_on >= ${firstDay}::date and starts_on <= ${lastDay}::date
    union all
    select 'retired', null, null, null, null from vehicle_retired where vehicle_id = any(${uuids(vehicleIds)})`.execute(
    database,
  );
  if (rows.some(({ kind }) => kind === "retired")) return [];
  const booked = rows.filter(({ kind }) => kind === "booked");
  const absent = rows.filter(({ kind }) => kind === "absent");
  const opening = Number(configuration.hours[0].slice(0, 2)) * 60 + Number(configuration.hours[0].slice(3, 5));
  const slots: TimeSpan[] = [];
  for (let day = firstDay; day <= lastDay && slots.length < wanted; day = addDays(day, 1)) {
    const hours = workingDay(day, configuration);
    if (!hours || absent.some((absence) => absence.first_day! <= day && day <= absence.last_day!)) continue;
    for (let minutes = opening; slots.length < wanted; minutes += configuration.slotMinutes) {
      if (minutes >= 24 * 60) break;
      const startsAt = zonedTime(day, clock(minutes), configuration.timeZone);
      const endsAt = new Date(startsAt.getTime() + duration * MINUTE);
      if (endsAt > hours.endsAt) break;
      if (startsAt <= start) continue;
      if (booked.some((appointment) => appointment.starts! < endsAt && startsAt < appointment.ends!)) continue;
      slots.push({ startsAt, endsAt });
    }
  }
  return slots;
}
