import type { Kysely } from "kysely";
import { inTransaction } from "@sharadox/database-web-library/transaction";
import { announce, lockAppointment, settle } from "@sharadox/schedule-web-library/appointment-write";
import { ScheduleRefusal } from "@sharadox/schedule-web-library/schedule-refusal";
import type { ScheduleDatabase } from "@sharadox/schedule-web-library/schedule-database/type";
import type { Appointment, ScheduleOptions } from "@sharadox/schedule-web-library/schedule/type";

/**
 * Marks a confirmed appointment done (the visit happened). Tells the application `appointment-finished`. Refusals:
 * `appointment-missing`, `appointment-closed`, `appointment-tentative`, `appointment-not-confirmed`.
 *
 * @example
 * await finishAppointment(database, appointmentId, { configuration });
 */
export async function finishAppointment(
  database: Kysely<ScheduleDatabase>,
  appointmentId: string,
  options: ScheduleOptions,
): Promise<Appointment> {
  return inTransaction(database, async (transaction) => {
    const { state } = await lockAppointment(transaction, appointmentId);
    if (state === "tentative") throw new ScheduleRefusal("appointment-tentative");
    if (state !== "confirmed") throw new ScheduleRefusal("appointment-not-confirmed");
    await settle(transaction, async () => {
      await transaction.insertInto("appointment_done").values({ appointment_id: appointmentId }).execute();
    });
    return announce(transaction, options, "appointment-finished", appointmentId);
  });
}
