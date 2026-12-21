import { sql, type Kysely } from "kysely";
import type { ScheduleDatabase } from "@sharadox/schedule-web-library/schedule-database/type";
import type { Team } from "@sharadox/schedule-web-library/schedule/type";

/**
 * Every team, by identifier, with its members' Account ids.
 *
 * @example
 * const teams = await listTeams(database); // [{ id, identifier: "fitters", memberIds: [anaId] }]
 */
export async function listTeams(database: Kysely<ScheduleDatabase>): Promise<Team[]> {
  const rows = await database
    .selectFrom("team")
    .select([
      "team.id",
      "team.identifier",
      sql<string[]>`coalesce((select jsonb_agg(member.account_id order by member.account_id)
        from team_member member where member.team_id = team.id), '[]'::jsonb)`.as("member_ids"),
    ])
    .orderBy("team.identifier")
    .execute();
  return rows.map((row) => ({ id: row.id, identifier: row.identifier, memberIds: row.member_ids }));
}
