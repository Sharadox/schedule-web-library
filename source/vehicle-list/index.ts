import { sql, type Kysely } from "kysely";
import type { ScheduleDatabase } from "@sharadox/schedule-web-library/schedule-database/type";
import type { Vehicle } from "@sharadox/schedule-web-library/schedule/type";

/**
 * The fleet by name, without the retired vehicles unless `includeRetired`.
 *
 * @example
 * const vehicles = await listVehicles(database); // [{ id, name: "Big Van", plate: "AA-00-BB", retired: false }]
 */
export async function listVehicles(
  database: Kysely<ScheduleDatabase>,
  { includeRetired = false }: { includeRetired?: boolean } = {},
): Promise<Vehicle[]> {
  let query = database
    .selectFrom("vehicle")
    .select([
      "vehicle.id",
      "vehicle.name",
      "vehicle.plate",
      sql<boolean>`exists (select 1 from vehicle_retired retired where retired.vehicle_id = vehicle.id)`.as("retired"),
    ])
    .orderBy("vehicle.name")
    .orderBy("vehicle.plate");
  if (!includeRetired) {
    query = query.where(
      sql<boolean>`not exists (select 1 from vehicle_retired retired where retired.vehicle_id = vehicle.id)`,
    );
  }
  return (await query.execute()).map(({ id, name, plate, retired }) => ({ id, name, plate, retired }));
}
