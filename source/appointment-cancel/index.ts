import type { Kysely } from "kysely";
import { inTransaction } from "@sharadox/database-web-library/transaction";
import { CANCEL_REASON_MAXIMUM_LENGTH } from "@sharadox/schedule-web-library/schedule";
import { announce, lockAppointment, settle } from "@sharadox/schedule-web-library/appointment-write";
import { ScheduleRefusal } from "@sharadox/schedule-web-library/schedule-refusal";
import type { ScheduleDatabase } from "@sharadox/schedule-web-library/schedule-database/type";
import type { Appointment, ScheduleOptions } from "@sharadox/schedule-web-library/schedule/type";

/**
 * Cancels an appointment, with why: it books nothing any more. Tells the application `appointment-canceled` (where
 * it cancels the reminders and tells the client). Refusals: `appointment-missing`, `appointment-closed`,
 * `reason-invalid`.
 *
 * @example
 * await cancelAppointment(database, { appointmentId, reason: "The client moved the delivery." }, { configuration });
 */
export async function cancelAppointment(
  database: Kysely<ScheduleDatabase>,
  { appointmentId, reason }: { appointmentId: string; reason: string },
  options: ScheduleOptions,
): Promise<Appointment> {
  const text = reason.trim();
  if (text.length === 0 || text.length > CANCEL_REASON_MAXIMUM_LENGTH) throw new ScheduleRefusal("reason-invalid");
  return inTransaction(database, async (transaction) => {
    await lockAppointment(transaction, appointmentId);
    await settle(transaction, async () => {
      await transaction
        .insertInto("appointment_canceled")
        .values({ appointment_id: appointmentId, reason_text: text })
        .execute();
    });
    return announce(transaction, options, "appointment-canceled", appointmentId);
  });
}
