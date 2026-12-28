import type { Kysely } from "kysely";
import { inTransaction } from "@sharadox/database-web-library/transaction";
import { ScheduleRefusal } from "@sharadox/schedule-web-library/schedule-refusal";
import { checkTeamIdentifier, refuseTeamError, writeTeamMembers } from "@sharadox/schedule-web-library/team-write";
import type { ScheduleDatabase } from "@sharadox/schedule-web-library/schedule-database/type";

/**
 * Changes a team: what is given replaces what was there (`memberIds` as a whole). Refusals: `team-missing`,
 * `identifier-invalid`, `identifier-taken`, `account-missing`.
 *
 * @example
 * await updateTeam(database, { teamId, memberIds: [anaId, ruiId] });
 */
export async function updateTeam(
  database: Kysely<ScheduleDatabase>,
  { teamId, identifier, memberIds }: { teamId: string; identifier?: string; memberIds?: readonly string[] },
): Promise<void> {
  if (identifier !== undefined) checkTeamIdentifier(identifier);
  try {
    await inTransaction(database, async (transaction) => {
      const found = await transaction
        .selectFrom("team")
        .select("id")
        .where("id", "=", teamId)
        .forUpdate()
        .executeTakeFirst();
      if (!found) throw new ScheduleRefusal("team-missing");
      if (identifier !== undefined) {
        await transaction.updateTable("team").set({ identifier }).where("id", "=", teamId).execute();
      }
      if (memberIds !== undefined) await writeTeamMembers(transaction, teamId, memberIds);
    });
  } catch (error) {
    if (error instanceof ScheduleRefusal) throw error;
    refuseTeamError(error);
  }
}
