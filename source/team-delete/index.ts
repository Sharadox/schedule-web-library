import type { Kysely } from "kysely";
import { databaseErrorCode } from "@sharadox/schedule-web-library/database-error-code";
import { ScheduleRefusal } from "@sharadox/schedule-web-library/schedule-refusal";
import type { ScheduleDatabase } from "@sharadox/schedule-web-library/schedule-database/type";

/**
 * Deletes a team and its memberships. Refusals: `team-missing`, `team-in-use` (an appointment books it: take it off
 * first, so no visit loses its people unseen).
 *
 * @example
 * await deleteTeam(database, teamId);
 */
export async function deleteTeam(database: Kysely<ScheduleDatabase>, teamId: string): Promise<void> {
  try {
    const deleted = await database.deleteFrom("team").where("id", "=", teamId).executeTakeFirst();
    if (deleted.numDeletedRows === 0n) throw new ScheduleRefusal("team-missing");
  } catch (error) {
    if (["23001", "23503"].includes(databaseErrorCode(error) ?? "")) throw new ScheduleRefusal("team-in-use");
    throw error;
  }
}
