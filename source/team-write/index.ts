import type { Kysely } from "kysely";
import { databaseErrorCode } from "@sharadox/schedule-web-library/database-error-code";
import { ScheduleRefusal } from "@sharadox/schedule-web-library/schedule-refusal";
import type { ScheduleDatabase } from "@sharadox/schedule-web-library/schedule-database/type";

/** A team's identifier: kebab-case, up to 64 characters. */
export const TEAM_IDENTIFIER = /^(?=.{1,64}$)[a-z0-9]+(-[a-z0-9]+)*$/;

/**
 * Checks a team's identifier, refusing `identifier-invalid`.
 *
 * @example
 * checkTeamIdentifier("fitters"); // "fitters"
 */
export function checkTeamIdentifier(identifier: string): string {
  if (!TEAM_IDENTIFIER.test(identifier)) throw new ScheduleRefusal("identifier-invalid");
  return identifier;
}

/**
 * Puts a team's members to exactly `memberIds` (inside the caller's transaction).
 *
 * @example
 * await writeTeamMembers(transaction, teamId, [anaId, ruiId]);
 */
export async function writeTeamMembers(
  transaction: Kysely<ScheduleDatabase>,
  teamId: string,
  memberIds: readonly string[],
): Promise<void> {
  const wanted = [...new Set(memberIds)];
  let removing = transaction.deleteFrom("team_member").where("team_id", "=", teamId);
  if (wanted.length > 0) removing = removing.where("account_id", "not in", wanted);
  await removing.execute();
  if (wanted.length === 0) return;
  await transaction
    .insertInto("team_member")
    .values(wanted.map((account_id) => ({ team_id: teamId, account_id })))
    .onConflict((conflict) => conflict.columns(["team_id", "account_id"]).doNothing())
    .execute();
}

/**
 * Turns a database error from writing a team into its refusal (`identifier-taken`, `account-missing`), or throws it
 * on.
 *
 * @example
 * try { … } catch (error) { refuseTeamError(error); }
 */
export function refuseTeamError(error: unknown): never {
  const code = databaseErrorCode(error);
  if (code === "23505") throw new ScheduleRefusal("identifier-taken");
  if (code === "23503") throw new ScheduleRefusal("account-missing");
  throw error;
}
