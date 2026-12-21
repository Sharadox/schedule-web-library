import type { Kysely } from "kysely";
import { inTransaction } from "@sharadox/database-web-library/transaction";
import { announce, lockAppointment, settle } from "@sharadox/schedule-web-library/appointment-write";
import { ScheduleRefusal } from "@sharadox/schedule-web-library/schedule-refusal";
import type { ScheduleDatabase } from "@sharadox/schedule-web-library/schedule-database/type";
import type { Appointment, ScheduleOptions } from "@sharadox/schedule-web-library/schedule/type";

/**
 * Confirms a planned appointment's time (staff agreed it with the client). Tells the application
 * `appointment-confirmed`. Refusals: `appointment-missing`, `appointment-closed`, `appointment-tentative`,
 * `appointment-confirmed`.
 *
 * @example
 * await confirmAppointment(database, appointmentId, { configuration, onEvent });
 */
export async function confirmAppointment(
  database: Kysely<ScheduleDatabase>,
  appointmentId: string,
  options: ScheduleOptions,
): Promise<Appointment> {
  return inTransaction(database, async (transaction) => {
    const { state } = await lockAppointment(transaction, appointmentId);
    if (state === "tentative") throw new ScheduleRefusal("appointment-tentative");
    if (state === "confirmed") throw new ScheduleRefusal("appointment-confirmed");
    await settle(transaction, async () => {
      await transaction.insertInto("appointment_confirmed").values({ appointment_id: appointmentId }).execute();
    });
    return announce(transaction, options, "appointment-confirmed", appointmentId);
  });
}
