import type { Kysely } from "kysely";
import { inTransaction } from "@sharadox/database-web-library/transaction";
import { announce, lockAppointment, refuseConflicts, settle } from "@sharadox/schedule-web-library/appointment-write";
import { ScheduleRefusal } from "@sharadox/schedule-web-library/schedule-refusal";
import type { ScheduleDatabase } from "@sharadox/schedule-web-library/schedule-database/type";
import type { Appointment, ScheduleOptions } from "@sharadox/schedule-web-library/schedule/type";

/**
 * The client's choice among the offered slots: the appointment takes the slot's time and is confirmed. Tells the
 * application `appointment-slot-chosen`, then `appointment-confirmed` (where it emails the confirmation with its
 * calendar file and plans the reminder). Refusals: `appointment-missing`, `appointment-closed`,
 * `appointment-not-tentative`, `slot-missing`, `time-past`, `appointment-conflict` (the time was taken meanwhile:
 * offer new slots).
 *
 * @example
 * await chooseAppointmentSlot(database, { appointmentId, slotId }, { configuration, onEvent });
 */
export async function chooseAppointmentSlot(
  database: Kysely<ScheduleDatabase>,
  { appointmentId, slotId }: { appointmentId: string; slotId: string },
  options: ScheduleOptions,
): Promise<Appointment> {
  const now = options.now ?? (() => new Date());
  return inTransaction(database, async (transaction) => {
    const appointment = await lockAppointment(transaction, appointmentId);
    if (appointment.state !== "tentative") throw new ScheduleRefusal("appointment-not-tentative");
    const slot = appointment.slots.find(({ id }) => id === slotId);
    if (!slot) throw new ScheduleRefusal("slot-missing");
    if (slot.startsAt.getTime() <= now().getTime()) throw new ScheduleRefusal("time-past");
    const { teamIds, accountIds, vehicleIds } = appointment;
    // The offer was checked against working hours (or allowed outside them) when it was made.
    await refuseConflicts(
      transaction,
      { ...slot, teamIds, accountIds, vehicleIds, exceptAppointmentId: appointmentId, workingHours: false },
      options.configuration,
    );
    await settle(transaction, async () => {
      await transaction
        .insertInto("appointment_slot_chosen")
        .values({ appointment_slot_id: slotId, appointment_id: appointmentId })
        .execute();
      await transaction.insertInto("appointment_confirmed").values({ appointment_id: appointmentId }).execute();
    });
    await announce(transaction, options, "appointment-slot-chosen", appointmentId);
    return announce(transaction, options, "appointment-confirmed", appointmentId);
  });
}
