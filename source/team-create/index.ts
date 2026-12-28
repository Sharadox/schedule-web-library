import type { Kysely } from "kysely";
import { inTransaction } from "@sharadox/database-web-library/transaction";
import { checkTeamIdentifier, refuseTeamError, writeTeamMembers } from "@sharadox/schedule-web-library/team-write";
import type { ScheduleDatabase } from "@sharadox/schedule-web-library/schedule-database/type";

/**
 * Creates a team with its identifier (kebab-case, its words from the configuration) and members' Accounts. Refusals:
 * `identifier-invalid`, `identifier-taken`, `account-missing`.
 *
 * @example
 * const teamId = await createTeam(database, { identifier: "fitters", memberIds: [anaId] });
 */
export async function createTeam(
  database: Kysely<ScheduleDatabase>,
  { identifier, memberIds = [] }: { identifier: string; memberIds?: readonly string[] },
): Promise<string> {
  checkTeamIdentifier(identifier);
  try {
    return await inTransaction(database, async (transaction) => {
      const { id } = await transaction
        .insertInto("team")
        .values({ identifier })
        .returning("id")
        .executeTakeFirstOrThrow();
      await writeTeamMembers(transaction, id, memberIds);
      return id;
    });
  } catch (error) {
    refuseTeamError(error);
  }
}
