import type { Kysely } from "kysely";
import { inTransaction } from "@sharadox/database-web-library/transaction";
import { ScheduleRefusal } from "@sharadox/schedule-web-library/schedule-refusal";
import type { ScheduleDatabase } from "@sharadox/schedule-web-library/schedule-database/type";

/**
 * Takes a vehicle out of the fleet: deleted when no appointment ever booked it, otherwise retired (kept for its
 * appointments' history, booked no more). Refusal: `vehicle-missing`.
 *
 * @example
 * const { outcome } = await deleteVehicle(database, vehicleId); // "deleted" or "retired"
 */
export async function deleteVehicle(
  database: Kysely<ScheduleDatabase>,
  vehicleId: string,
): Promise<{ outcome: "deleted" | "retired" }> {
  return inTransaction(database, async (transaction) => {
    const found = await transaction
      .selectFrom("vehicle")
      .select("id")
      .where("id", "=", vehicleId)
      .forUpdate()
      .executeTakeFirst();
    if (!found) throw new ScheduleRefusal("vehicle-missing");
    const used = await transaction
      .selectFrom("appointment_vehicle")
      .select("id")
      .where("vehicle_id", "=", vehicleId)
      .limit(1)
      .executeTakeFirst();
    if (!used) {
      await transaction.deleteFrom("vehicle").where("id", "=", vehicleId).execute();
      return { outcome: "deleted" as const };
    }
    await transaction
      .insertInto("vehicle_retired")
      .values({ vehicle_id: vehicleId })
      .onConflict((conflict) => conflict.column("vehicle_id").doNothing())
      .execute();
    return { outcome: "retired" as const };
  });
}
