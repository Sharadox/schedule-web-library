import type { Kysely } from "kysely";
import { inTransaction } from "@sharadox/database-web-library/transaction";
import {
  announce,
  checkSpan,
  lockAppointment,
  refuseConflicts,
  settle,
  writeResources,
} from "@sharadox/schedule-web-library/appointment-write";
import { ScheduleRefusal } from "@sharadox/schedule-web-library/schedule-refusal";
import type { AppointmentUpdate } from "@sharadox/schedule-web-library/appointment-update/type";
import type { ScheduleDatabase } from "@sharadox/schedule-web-library/schedule-database/type";
import type { Appointment, ScheduleOptions } from "@sharadox/schedule-web-library/schedule/type";

/**
 * Changes an appointment's time, address or what it books ("Set Time" included). A new time on a tentative
 * appointment ends the wait for the client's choice (the slots stay as its history); a new time on a confirmed one
 * takes the confirmation back, to be confirmed again (and the client told). Tells the application
 * `appointment-updated`. Refusals: `appointment-missing`, `appointment-closed`, `time-invalid`,
 * `appointment-conflict`, `team-missing`, `vehicle-missing`, `account-missing`.
 *
 * @example
 * await updateAppointment(database, { appointmentId, startsAt, endsAt }, { configuration, onEvent });
 */
export async function updateAppointment(
  database: Kysely<ScheduleDatabase>,
  { appointmentId, startsAt, endsAt, addressId, outsideWorkingHours = false, ...resources }: AppointmentUpdate,
  options: ScheduleOptions,
): Promise<Appointment> {
  if ((startsAt === undefined) !== (endsAt === undefined)) throw new ScheduleRefusal("time-invalid");
  const time = startsAt && endsAt ? { startsAt, endsAt } : undefined;
  if (time) checkSpan(time);
  return inTransaction(database, async (transaction) => {
    const appointment = await lockAppointment(transaction, appointmentId);
    const moved =
      time !== undefined &&
      (time.startsAt.getTime() !== appointment.startsAt.getTime() ||
        time.endsAt.getTime() !== appointment.endsAt.getTime());
    const tentative = appointment.state === "tentative" && time === undefined;
    if (!tentative) {
      await refuseConflicts(
        transaction,
        {
          startsAt: time?.startsAt ?? appointment.startsAt,
          endsAt: time?.endsAt ?? appointment.endsAt,
          teamIds: resources.teamIds ?? appointment.teamIds,
          accountIds: resources.accountIds ?? appointment.accountIds,
          vehicleIds: resources.vehicleIds ?? appointment.vehicleIds,
          exceptAppointmentId: appointmentId,
          workingHours: !outsideWorkingHours,
        },
        options.configuration,
      );
    }
    await settle(transaction, async () => {
      if (time) {
        await transaction.deleteFrom("appointment_tentative").where("appointment_id", "=", appointmentId).execute();
        if (moved)
          await transaction.deleteFrom("appointment_confirmed").where("appointment_id", "=", appointmentId).execute();
      }
      if (moved || addressId !== undefined) {
        await transaction
          .updateTable("appointment")
          .set({
            starts_at: time?.startsAt ?? appointment.startsAt,
            ends_at: time?.endsAt ?? appointment.endsAt,
            address_id: addressId ?? appointment.addressId,
          })
          .where("id", "=", appointmentId)
          .execute();
      }
      await writeResources(transaction, appointmentId, resources);
    });
    return announce(transaction, options, "appointment-updated", appointmentId);
  });
}
