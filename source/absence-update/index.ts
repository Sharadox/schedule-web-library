import type { Kysely } from "kysely";
import { checkAbsenceDays } from "@sharadox/schedule-web-library/absence-check";
import { ScheduleRefusal } from "@sharadox/schedule-web-library/schedule-refusal";
import type { ScheduleDatabase } from "@sharadox/schedule-web-library/schedule-database/type";

/**
 * Moves an absence's days. Refusals: `absence-missing`, `absence-invalid`.
 *
 * @example
 * await updateAbsence(database, { absenceId, startsOn: "2027-08-09", endsOn: "2027-08-20" });
 */
export async function updateAbsence(
  database: Kysely<ScheduleDatabase>,
  { absenceId, startsOn, endsOn }: { absenceId: string; startsOn: string; endsOn: string },
): Promise<void> {
  checkAbsenceDays(startsOn, endsOn);
  const updated = await database
    .updateTable("absence")
    .set({ starts_on: startsOn, ends_on: endsOn })
    .where("id", "=", absenceId)
    .executeTakeFirst();
  if (updated.numUpdatedRows === 0n) throw new ScheduleRefusal("absence-missing");
}
