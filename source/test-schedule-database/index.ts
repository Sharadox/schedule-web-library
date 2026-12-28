import { sql } from "kysely";
import { createMemoryDatabase } from "@sharadox/database-web-library/memory-database";
import { migrateSchedule } from "@sharadox/schedule-web-library/schedule-migrate";
import type { ScheduleDatabase } from "@sharadox/schedule-web-library/schedule-database/type";
import type { TestScheduleDatabase } from "@sharadox/schedule-web-library/test-schedule-database/type";

/** Makes a row in one of the stand-in tables and returns its id. */
async function insertId(database: TestScheduleDatabase["database"], table: "account" | "application_account") {
  const { rows } = await sql<{
    id: string;
  }>`insert into ${sql.table(`account.${table}`)} default values returning id`.execute(database);
  return rows[0]!.id;
}

/**
 * A Postgres in memory (PGlite) with the schedule's tables migrated into `platform`, the connection looking there
 * first, and stand-ins for the account system's `account.account` and `account.application_account` (an id each):
 * for this library's tests, and for any application's tests of scheduling without the account system.
 *
 * @example
 * const memory = await createTestScheduleDatabase();
 * const teamId = await createTeam(memory.database, { identifier: "fitters", memberIds: [await memory.createAccount()] });
 * await memory.close();
 */
export async function createTestScheduleDatabase(): Promise<TestScheduleDatabase> {
  const memory = await createMemoryDatabase<ScheduleDatabase>();
  const { database } = memory;
  await sql`create schema account;
    create table account.account (id uuid primary key default uuidv7());
    create table account.application_account (id uuid primary key default uuidv7())`.execute(database);
  await migrateSchedule(database);
  await sql`select set_config('search_path', 'platform, public', false)`.execute(database);
  return {
    ...memory,
    createAccount: () => insertId(database, "account"),
    createActor: () => insertId(database, "application_account"),
    deleteAccount: async (accountId) => {
      await sql`delete from account.account where id = ${accountId}`.execute(database);
    },
  };
}
