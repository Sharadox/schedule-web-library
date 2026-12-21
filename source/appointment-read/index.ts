import type { Kysely } from "kysely";
import { selectAppointments } from "@sharadox/schedule-web-library/appointment-select";
import type { ScheduleDatabase } from "@sharadox/schedule-web-library/schedule-database/type";
import type { Appointment } from "@sharadox/schedule-web-library/schedule/type";

/**
 * One appointment with its state, what it books and its slots, or null.
 *
 * @example
 * const appointment = await readAppointment(database, appointmentId);
 */
export async function readAppointment(
  database: Kysely<ScheduleDatabase>,
  appointmentId: string,
): Promise<Appointment | null> {
  const [appointment] = await selectAppointments(database, { ids: [appointmentId] });
  return appointment ?? null;
}
