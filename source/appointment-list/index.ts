import type { Kysely } from "kysely";
import { selectAppointments } from "@sharadox/schedule-web-library/appointment-select";
import { ScheduleRefusal } from "@sharadox/schedule-web-library/schedule-refusal";
import type { AppointmentFilter } from "@sharadox/schedule-web-library/appointment-select/type";
import type { ScheduleDatabase } from "@sharadox/schedule-web-library/schedule-database/type";
import type { Appointment } from "@sharadox/schedule-web-library/schedule/type";

/** The longest time one list covers: a calendar's month view and its neighbors' days. */
export const APPOINTMENT_LIST_MAXIMUM_DAYS = 62;

/**
 * The appointments overlapping a time (`from` included, `to` excluded, at most 62 days apart), by start: the calendar's
 * day, week or month, optionally of some teams, people (named or in a booked team) or vehicles, or states. Refusal:
 * `time-invalid`.
 *
 * @example
 * const week = await listAppointments(database, { from, to, teamIds: [fitters] });
 */
export async function listAppointments(
  database: Kysely<ScheduleDatabase>,
  { from, to, ...filter }: Omit<AppointmentFilter, "ids" | "from" | "to"> & { from: Date; to: Date },
): Promise<Appointment[]> {
  const length = to.getTime() - from.getTime();
  if (!(length > 0 && length <= APPOINTMENT_LIST_MAXIMUM_DAYS * 86_400_000)) throw new ScheduleRefusal("time-invalid");
  return selectAppointments(database, { ...filter, from, to });
}
