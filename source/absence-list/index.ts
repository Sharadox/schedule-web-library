import { sql, type Kysely } from "kysely";
import type { ScheduleDatabase } from "@sharadox/schedule-web-library/schedule-database/type";
import type { Absence } from "@sharadox/schedule-web-library/schedule/type";

/**
 * Absences by their first day, of some people only (`accountIds`) and touching the days from `from` to `to`
 * (`yyyy-mm-dd`, included) when given.
 *
 * @example
 * const absences = await listAbsences(database, { from: "2027-08-01", to: "2027-08-31" });
 */
export async function listAbsences(
  database: Kysely<ScheduleDatabase>,
  { accountIds, from, to }: { accountIds?: readonly string[]; from?: string; to?: string } = {},
): Promise<Absence[]> {
  let query = database
    .selectFrom("absence")
    .select([
      "id",
      "account_id",
      sql<string>`to_char(starts_on, 'YYYY-MM-DD')`.as("starts"),
      sql<string>`to_char(ends_on, 'YYYY-MM-DD')`.as("ends"),
    ])
    .orderBy("starts_on")
    .orderBy("id");
  if (accountIds) query = query.where("account_id", "in", accountIds.length > 0 ? [...accountIds] : [null as never]);
  if (from) query = query.where("ends_on", ">=", from);
  if (to) query = query.where("starts_on", "<=", to);
  return (await query.execute()).map((row) => ({
    id: row.id,
    accountId: row.account_id,
    startsOn: row.starts,
    endsOn: row.ends,
  }));
}
