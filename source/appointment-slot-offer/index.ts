import { sql, type Kysely } from "kysely";
import { inTransaction } from "@sharadox/database-web-library/transaction";
import { APPOINTMENT_SLOT_MAXIMUM } from "@sharadox/schedule-web-library/schedule";
import { findConflicts } from "@sharadox/schedule-web-library/conflict-find";
import { announce, checkSpan, lockAppointment, settle } from "@sharadox/schedule-web-library/appointment-write";
import { ScheduleRefusal } from "@sharadox/schedule-web-library/schedule-refusal";
import type { SlotOffer, SlotWrite } from "@sharadox/schedule-web-library/appointment-slot-offer/type";
import type { ScheduleDatabase } from "@sharadox/schedule-web-library/schedule-database/type";
import type { Appointment, Conflict, ScheduleOptions } from "@sharadox/schedule-web-library/schedule/type";

/**
 * Writes an offer in the caller's transaction (what `offerAppointmentSlots` and `createAppointment` use): checks the
 * slots (1 to the maximum, each a real span starting at its own time, in the future, free for what the appointment
 * books), replaces any earlier slots, choice and confirmation, marks the appointment tentative and puts its time on
 * the first slot. Refusals: `slots-invalid`, `time-past`, `appointment-conflict`.
 *
 * @example
 * await writeSlots(transaction, { appointmentId, slots, teamIds }, options);
 */
export async function writeSlots(
  transaction: Kysely<ScheduleDatabase>,
  { appointmentId, slots, outsideWorkingHours = false, ...resources }: SlotWrite,
  { configuration, now = () => new Date() }: ScheduleOptions,
): Promise<void> {
  const sorted = [...slots].sort((first, second) => first.startsAt.getTime() - second.startsAt.getTime());
  const starts = new Set(sorted.map(({ startsAt }) => startsAt.getTime()));
  if (sorted.length === 0 || sorted.length > APPOINTMENT_SLOT_MAXIMUM || starts.size !== sorted.length) {
    throw new ScheduleRefusal("slots-invalid");
  }
  for (const slot of sorted) checkSpan(slot, "slots-invalid");
  if (sorted[0]!.startsAt.getTime() <= now().getTime()) throw new ScheduleRefusal("time-past");
  const conflicts: Conflict[] = [];
  for (const slot of sorted) {
    const found = await findConflicts(
      transaction,
      { ...slot, ...resources, exceptAppointmentId: appointmentId, workingHours: !outsideWorkingHours },
      configuration,
    );
    for (const conflict of found) {
      if (!conflicts.some((known) => JSON.stringify(known) === JSON.stringify(conflict))) conflicts.push(conflict);
    }
  }
  if (conflicts.length > 0) throw new ScheduleRefusal("appointment-conflict", conflicts);
  await transaction.deleteFrom("appointment_confirmed").where("appointment_id", "=", appointmentId).execute();
  await transaction.deleteFrom("appointment_slot").where("appointment_id", "=", appointmentId).execute();
  await sql`insert into appointment_tentative (appointment_id) values (${appointmentId})
    on conflict (appointment_id) do nothing`.execute(transaction);
  await transaction
    .insertInto("appointment_slot")
    .values(
      sorted.map(({ startsAt, endsAt }) => ({ appointment_id: appointmentId, starts_at: startsAt, ends_at: endsAt })),
    )
    .execute();
  await transaction
    .updateTable("appointment")
    .set({ starts_at: sorted[0]!.startsAt, ends_at: sorted[0]!.endsAt })
    .where("id", "=", appointmentId)
    .execute();
}

/**
 * Offers slots for an appointment, for the client to choose one (`chooseAppointmentSlot`): it becomes tentative and
 * books nothing until then; earlier slots, a choice and a confirmation are replaced. Tells the application
 * `appointment-slots-offered` (where it emails "Choose a Time for Your Visit"). Refusals: `appointment-missing`,
 * `appointment-closed`, `slots-invalid`, `time-past`, `appointment-conflict`.
 *
 * @example
 * await offerAppointmentSlots(database, { appointmentId, slots: suggested }, { configuration, onEvent });
 */
export async function offerAppointmentSlots(
  database: Kysely<ScheduleDatabase>,
  offer: SlotOffer,
  options: ScheduleOptions,
): Promise<Appointment> {
  return inTransaction(database, async (transaction) => {
    const appointment = await lockAppointment(transaction, offer.appointmentId);
    const { teamIds, accountIds, vehicleIds } = appointment;
    await settle(transaction, () => writeSlots(transaction, { ...offer, teamIds, accountIds, vehicleIds }, options));
    return announce(transaction, options, "appointment-slots-offered", offer.appointmentId);
  });
}
