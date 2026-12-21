import type { Kysely } from "kysely";
import { ScheduleRefusal } from "@sharadox/schedule-web-library/schedule-refusal";
import type { ScheduleDatabase } from "@sharadox/schedule-web-library/schedule-database/type";

/**
 * Deletes an absence. Refusal: `absence-missing`.
 *
 * @example
 * await deleteAbsence(database, absenceId);
 */
export async function deleteAbsence(database: Kysely<ScheduleDatabase>, absenceId: string): Promise<void> {
  const deleted = await database.deleteFrom("absence").where("id", "=", absenceId).executeTakeFirst();
  if (deleted.numDeletedRows === 0n) throw new ScheduleRefusal("absence-missing");
}
