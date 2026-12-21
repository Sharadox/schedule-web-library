import type { Kysely } from "kysely";
import { checkAbsenceDays } from "@sharadox/schedule-web-library/absence-check";
import { databaseErrorCode } from "@sharadox/database-web-library/database-error-code";
import { ScheduleRefusal } from "@sharadox/schedule-web-library/schedule-refusal";
import type { ScheduleDatabase } from "@sharadox/schedule-web-library/schedule-database/type";

/**
 * Records a person's holidays or leave, whole days in the company's time zone (first and last included): they are
 * then a conflict for any appointment booking them. Refusals: `absence-invalid`, `account-missing`.
 *
 * @example
 * const absenceId = await createAbsence(database, { accountId, startsOn: "2027-08-02", endsOn: "2027-08-13" });
 */
export async function createAbsence(
  database: Kysely<ScheduleDatabase>,
  { accountId, startsOn, endsOn }: { accountId: string; startsOn: string; endsOn: string },
): Promise<string> {
  checkAbsenceDays(startsOn, endsOn);
  try {
    const { id } = await database
      .insertInto("absence")
      .values({ account_id: accountId, starts_on: startsOn, ends_on: endsOn })
      .returning("id")
      .executeTakeFirstOrThrow();
    return id;
  } catch (error) {
    if (databaseErrorCode(error) === "23503") throw new ScheduleRefusal("account-missing");
    throw error;
  }
}
