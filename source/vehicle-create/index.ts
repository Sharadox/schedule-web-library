import type { Kysely } from "kysely";
import { databaseErrorCode } from "@sharadox/database-web-library/database-error-code";
import { ScheduleRefusal } from "@sharadox/schedule-web-library/schedule-refusal";
import { normalizeVehicle } from "@sharadox/schedule-web-library/vehicle-normalize";
import type { ScheduleDatabase } from "@sharadox/schedule-web-library/schedule-database/type";

/**
 * Adds a vehicle to the fleet. Refusals: `vehicle-invalid`, `plate-taken`.
 *
 * @example
 * const vehicleId = await createVehicle(database, { name: "Big Van", plate: "AA-00-BB" });
 */
export async function createVehicle(
  database: Kysely<ScheduleDatabase>,
  vehicle: { name: string; plate: string },
): Promise<string> {
  try {
    const { id } = await database
      .insertInto("vehicle")
      .values(normalizeVehicle(vehicle))
      .returning("id")
      .executeTakeFirstOrThrow();
    return id;
  } catch (error) {
    if (databaseErrorCode(error) === "23505") throw new ScheduleRefusal("plate-taken");
    throw error;
  }
}
