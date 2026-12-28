import type { Kysely } from "kysely";
import { inTransaction } from "@sharadox/database-web-library/transaction";
import { writeSlots } from "@sharadox/schedule-web-library/appointment-slot-offer";
import {
  announce,
  checkSpan,
  refuseConflicts,
  settle,
  writeResources,
} from "@sharadox/schedule-web-library/appointment-write";
import { ScheduleRefusal } from "@sharadox/schedule-web-library/schedule-refusal";
import type { AppointmentInput } from "@sharadox/schedule-web-library/appointment-create/type";
import type { ScheduleDatabase } from "@sharadox/schedule-web-library/schedule-database/type";
import type { Appointment, ScheduleOptions } from "@sharadox/schedule-web-library/schedule/type";

/**
 * Creates an appointment at an address, booking teams, people and vehicles: with its time (state `planned`, to be
 * confirmed), or with slots for the client to choose from (state `tentative`, booking nothing until one is chosen).
 * Tells the application `appointment-created` (then `appointment-slots-offered`). Refusals: `time-invalid`,
 * `slots-invalid`, `time-past`, `appointment-conflict`, `team-missing`, `vehicle-missing`, `account-missing`.
 *
 * @example
 * const appointment = await createAppointment(database, { addressId, startsAt, endsAt, teamIds: [fitters] }, { configuration });
 */
export async function createAppointment(
  database: Kysely<ScheduleDatabase>,
  { addressId, startsAt, endsAt, slots, outsideWorkingHours = false, ...resources }: AppointmentInput,
  options: ScheduleOptions,
): Promise<Appointment> {
  if (slots?.length === 0) throw new ScheduleRefusal("slots-invalid");
  const time = slots ? slots[0]! : { startsAt: startsAt!, endsAt: endsAt! };
  checkSpan(time, slots ? "slots-invalid" : "time-invalid");
  return inTransaction(database, async (transaction) => {
    if (!slots) {
      await refuseConflicts(
        transaction,
        { ...time, ...resources, workingHours: !outsideWorkingHours },
        options.configuration,
      );
    }
    const id = await settle(transaction, async () => {
      const { id } = await transaction
        .insertInto("appointment")
        .values({ starts_at: time.startsAt, ends_at: time.endsAt, address_id: addressId })
        .returning("id")
        .executeTakeFirstOrThrow();
      await writeResources(transaction, id, resources);
      if (slots)
        await writeSlots(transaction, { appointmentId: id, slots, outsideWorkingHours, ...resources }, options);
      return id;
    });
    const created = await announce(transaction, options, "appointment-created", id);
    return slots ? announce(transaction, options, "appointment-slots-offered", id) : created;
  });
}
