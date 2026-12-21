import type { Kysely } from "kysely";
import { databaseErrorCode } from "@sharadox/schedule-web-library/database-error-code";
import { ScheduleRefusal } from "@sharadox/schedule-web-library/schedule-refusal";
import { normalizeVehicle } from "@sharadox/schedule-web-library/vehicle-normalize";
import type { ScheduleDatabase } from "@sharadox/schedule-web-library/schedule-database/type";

/**
 * Changes a vehicle's name and plate. Refusals: `vehicle-missing`, `vehicle-invalid`, `plate-taken`.
 *
 * @example
 * await updateVehicle(database, { vehicleId, name: "Small Van", plate: "CC-11-DD" });
 */
export async function updateVehicle(
  database: Kysely<ScheduleDatabase>,
  { vehicleId, ...vehicle }: { vehicleId: string; name: string; plate: string },
): Promise<void> {
  const values = normalizeVehicle(vehicle);
  try {
    const updated = await database.updateTable("vehicle").set(values).where("id", "=", vehicleId).executeTakeFirst();
    if (updated.numUpdatedRows === 0n) throw new ScheduleRefusal("vehicle-missing");
  } catch (error) {
    if (databaseErrorCode(error) === "23505") throw new ScheduleRefusal("plate-taken");
    throw error;
  }
}
