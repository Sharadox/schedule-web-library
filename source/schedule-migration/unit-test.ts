import { sql, type Kysely } from "kysely";
import { afterAll, beforeAll, expect, test } from "vitest";
import {
  createScheduleMigrations,
  SCHEDULE_MIGRATION_TABLE,
  SCHEDULE_OUTSIDE_REFERENCES,
  SCHEDULE_TABLES,
} from "@sharadox/schedule-web-library/schedule-migration";
import { createTestScheduleDatabase } from "@sharadox/schedule-web-library/test-schedule-database";
import type { TestScheduleDatabase } from "@sharadox/schedule-web-library/test-schedule-database/type";
import type { ScheduleDatabase } from "@sharadox/schedule-web-library/schedule-database/type";

let memory: TestScheduleDatabase;
beforeAll(async () => {
  memory = await createTestScheduleDatabase();
});
afterAll(() => memory.close());

type Work = (transaction: Kysely<ScheduleDatabase>) => Promise<unknown>;
const inTransaction = (work: Work) => memory.database.transaction().execute(work);
const ADDRESS = "0190f0b8-0000-7000-8000-000000000001";

/** An appointment from `start` to `end` (ISO instants), with what it books. */
async function appointment(
  start: string,
  end: string,
  {
    teamIds = [],
    accountIds = [],
    vehicleIds = [],
  }: { teamIds?: string[]; accountIds?: string[]; vehicleIds?: string[] } = {},
): Promise<string> {
  return (await inTransaction(async (transaction) => {
    const { id } = await transaction
      .insertInto("appointment")
      .values({ starts_at: new Date(start), ends_at: new Date(end), address_id: ADDRESS })
      .returning("id")
      .executeTakeFirstOrThrow();
    for (const team_id of teamIds)
      await transaction.insertInto("appointment_team").values({ appointment_id: id, team_id }).execute();
    for (const account_id of accountIds)
      await transaction.insertInto("appointment_person").values({ appointment_id: id, account_id }).execute();
    for (const vehicle_id of vehicleIds)
      await transaction.insertInto("appointment_vehicle").values({ appointment_id: id, vehicle_id }).execute();
    return id;
  })) as string;
}

const team = async (identifier: string, members: string[] = []) =>
  (await inTransaction(async (transaction) => {
    const { id } = await transaction
      .insertInto("team")
      .values({ identifier })
      .returning("id")
      .executeTakeFirstOrThrow();
    for (const account_id of members)
      await transaction.insertInto("team_member").values({ team_id: id, account_id }).execute();
    return id;
  })) as string;

const vehicle = async (plate: string) =>
  (await memory.database.insertInto("vehicle").values({ name: "Van", plate }).returning("id").executeTakeFirstOrThrow())
    .id;

test("names its migrations and record table, and refuses names that aren't plain", () => {
  expect(SCHEDULE_MIGRATION_TABLE).toBe("schedule_migration");
  expect(createScheduleMigrations().map(({ name }) => name)).toEqual(["0001-schedule"]);
  expect(() => createScheduleMigrations({ accountTable: "account.account; drop" })).toThrow(
    "is not a plain table name",
  );
  expect(() => createScheduleMigrations({ schema: "Platform" })).toThrow();
  expect(createScheduleMigrations({ schema: "shop" })[0]!.sql).toContain("set search_path = shop");
  expect(SCHEDULE_OUTSIDE_REFERENCES).toEqual([{ table: "appointment", column: "address_id", references: "address" }]);
});

test("lists every table it makes, each with the audit columns", async () => {
  const { rows } = await sql<{ table_name: string }>`select table_name from information_schema.tables
    where table_schema = 'platform' and table_name <> ${SCHEDULE_MIGRATION_TABLE}`.execute(memory.database);
  expect(rows.map(({ table_name }) => table_name).sort()).toEqual([...SCHEDULE_TABLES].sort());
  const { rows: audited } = await sql<{ count: number }>`select count(distinct table_name)::int as count
    from information_schema.columns where table_schema = 'platform' and column_name = 'last_updated_by'`.execute(
    memory.database,
  );
  expect(audited[0]!.count).toBe(SCHEDULE_TABLES.length);
});

test("a team's identifier is kebab-case and unique whatever its case", async () => {
  await team("fitters");
  await expect(team("Fitters")).rejects.toThrow("team_identifier_check");
  await expect(team("fitters")).rejects.toThrow("team_identifier_key");
});

test("a vehicle has a name and a plate, unique, in capitals", async () => {
  await vehicle("AA-00-BB");
  await expect(vehicle("AA-00-BB")).rejects.toThrow("vehicle_plate_key");
  await expect(vehicle("aa-00-bb")).rejects.toThrow("vehicle_plate_check");
  await expect(
    memory.database.insertInto("vehicle").values({ name: " Van", plate: "CC-11-DD" }).execute(),
  ).rejects.toThrow("vehicle_name_check");
});

test("an appointment ends after it starts, within a week", async () => {
  await expect(appointment("2027-01-04T10:00:00Z", "2027-01-04T10:00:00Z")).rejects.toThrow("appointment_time_check");
  await expect(appointment("2027-01-04T10:00:00Z", "2027-01-12T10:00:00Z")).rejects.toThrow("appointment_time_check");
});

test("two booked appointments can't share a team, a person or a vehicle at once", async () => {
  const [ana, rui] = [await memory.createAccount(), await memory.createAccount()];
  const fitters = await team("overlap-fitters", [ana]);
  const van = await vehicle("EE-22-FF");
  await appointment("2027-02-01T09:00:00Z", "2027-02-01T11:00:00Z", { teamIds: [fitters], vehicleIds: [van] });
  // Back to back is fine.
  await appointment("2027-02-01T11:00:00Z", "2027-02-01T12:00:00Z", { teamIds: [fitters], vehicleIds: [van] });
  await expect(appointment("2027-02-01T10:00:00Z", "2027-02-01T10:30:00Z", { teamIds: [fitters] })).rejects.toThrow(
    "appointment overlaps another on a team, a person or a vehicle",
  );
  await expect(appointment("2027-02-01T10:00:00Z", "2027-02-01T10:30:00Z", { vehicleIds: [van] })).rejects.toThrow(
    "overlaps",
  );
  // Ana is in the team: booking her alone at the same time is a conflict; Rui is free.
  await expect(appointment("2027-02-01T10:00:00Z", "2027-02-01T10:30:00Z", { accountIds: [ana] })).rejects.toThrow(
    "overlaps",
  );
  await appointment("2027-02-01T10:00:00Z", "2027-02-01T10:30:00Z", { accountIds: [rui] });
  // Moving an appointment onto another is refused too.
  const later = await appointment("2027-02-01T14:00:00Z", "2027-02-01T15:00:00Z", { accountIds: [rui] });
  await expect(
    memory.database
      .updateTable("appointment")
      .set({ starts_at: new Date("2027-02-01T10:15:00Z") })
      .where("id", "=", later)
      .execute(),
  ).rejects.toThrow("overlaps");
});

test("tentative and canceled appointments book nothing", async () => {
  const van = await vehicle("GG-33-HH");
  const first = await appointment("2027-03-01T09:00:00Z", "2027-03-01T11:00:00Z", { vehicleIds: [van] });
  await memory.database
    .insertInto("appointment_canceled")
    .values({ appointment_id: first, reason_text: "Moved" })
    .execute();
  await appointment("2027-03-01T09:00:00Z", "2027-03-01T11:00:00Z", { vehicleIds: [van] });
  // Taking a cancelation back books it again, and is refused when the time was taken.
  await expect(
    memory.database.deleteFrom("appointment_canceled").where("appointment_id", "=", first).execute(),
  ).rejects.toThrow("overlaps");
  await inTransaction(async (transaction) => {
    const { id } = await transaction
      .insertInto("appointment")
      .values({
        starts_at: new Date("2027-03-01T09:00:00Z"),
        ends_at: new Date("2027-03-01T11:00:00Z"),
        address_id: ADDRESS,
      })
      .returning("id")
      .executeTakeFirstOrThrow();
    await transaction.insertInto("appointment_vehicle").values({ appointment_id: id, vehicle_id: van }).execute();
    await transaction.insertInto("appointment_tentative").values({ appointment_id: id }).execute();
    await transaction
      .insertInto("appointment_slot")
      .values({
        appointment_id: id,
        starts_at: new Date("2027-03-01T09:00:00Z"),
        ends_at: new Date("2027-03-01T11:00:00Z"),
      })
      .execute();
  });
});

test("a tentative appointment has slots; choosing one copies its time and ends the tentative state", async () => {
  const id = await appointment("2027-04-05T09:00:00Z", "2027-04-05T11:00:00Z");
  await expect(
    memory.database.insertInto("appointment_tentative").values({ appointment_id: id }).execute(),
  ).rejects.toThrow("a tentative appointment has offered slots");
  await expect(
    memory.database
      .insertInto("appointment_slot")
      .values({
        appointment_id: id,
        starts_at: new Date("2027-04-05T09:00:00Z"),
        ends_at: new Date("2027-04-05T11:00:00Z"),
      })
      .execute(),
  ).rejects.toThrow("slots are offered only while an appointment is tentative");
  const [first, slot] = (await inTransaction(async (transaction) => {
    await transaction.insertInto("appointment_tentative").values({ appointment_id: id }).execute();
    const offered = await transaction
      .insertInto("appointment_slot")
      .values([
        { appointment_id: id, starts_at: new Date("2027-04-05T09:00:00Z"), ends_at: new Date("2027-04-05T11:00:00Z") },
        { appointment_id: id, starts_at: new Date("2027-04-06T13:00:00Z"), ends_at: new Date("2027-04-06T15:00:00Z") },
      ])
      .returning("id")
      .execute();
    return offered.map(({ id }) => id);
  })) as string[];
  await expect(
    memory.database
      .insertInto("appointment_slot")
      .values({
        appointment_id: id,
        starts_at: new Date("2027-04-05T09:00:00Z"),
        ends_at: new Date("2027-04-05T09:30:00Z"),
      })
      .execute(),
  ).rejects.toThrow("appointment_slot_time_key");
  await memory.database
    .insertInto("appointment_slot_chosen")
    .values({ appointment_slot_id: slot!, appointment_id: id })
    .execute();
  const chosen = await memory.database
    .selectFrom("appointment")
    .selectAll()
    .where("id", "=", id)
    .executeTakeFirstOrThrow();
  expect([chosen.starts_at.toISOString(), chosen.ends_at.toISOString()]).toEqual([
    "2027-04-06T13:00:00.000Z",
    "2027-04-06T15:00:00.000Z",
  ]);
  expect(await memory.database.selectFrom("appointment_tentative").where("appointment_id", "=", id).execute()).toEqual(
    [],
  );
  // Only while it is tentative, and only a slot of the same appointment.
  await expect(
    memory.database.deleteFrom("appointment_slot_chosen").where("appointment_id", "=", id).execute(),
  ).resolves.toBeDefined();
  await expect(
    memory.database
      .insertInto("appointment_slot_chosen")
      .values({ appointment_slot_id: first!, appointment_id: id })
      .execute(),
  ).rejects.toThrow("a slot is chosen only while its appointment is tentative");
  const other = await appointment("2027-04-07T09:00:00Z", "2027-04-07T11:00:00Z");
  await expect(
    memory.database
      .insertInto("appointment_slot_chosen")
      .values({ appointment_slot_id: first!, appointment_id: other })
      .execute(),
  ).rejects.toThrow("appointment_slot_chosen_slot_fkey");
});

test("refuses impossible states: confirmed while tentative, done before confirmed, done and canceled", async () => {
  const id = await appointment("2027-05-03T09:00:00Z", "2027-05-03T11:00:00Z");
  await expect(memory.database.insertInto("appointment_done").values({ appointment_id: id }).execute()).rejects.toThrow(
    "an appointment is done only once confirmed, and never once canceled",
  );
  await memory.database.insertInto("appointment_confirmed").values({ appointment_id: id }).execute();
  await expect(
    inTransaction(async (transaction) => {
      await transaction.insertInto("appointment_tentative").values({ appointment_id: id }).execute();
      await transaction
        .insertInto("appointment_slot")
        .values({
          appointment_id: id,
          starts_at: new Date("2027-05-03T09:00:00Z"),
          ends_at: new Date("2027-05-03T10:00:00Z"),
        })
        .execute();
    }),
  ).rejects.toThrow("a tentative appointment isn't confirmed");
  await memory.database.insertInto("appointment_done").values({ appointment_id: id }).execute();
  await expect(
    memory.database.insertInto("appointment_canceled").values({ appointment_id: id, reason_text: "No" }).execute(),
  ).rejects.toThrow("never once canceled");
  await expect(
    memory.database.insertInto("appointment_canceled").values({ appointment_id: id, reason_text: " " }).execute(),
  ).rejects.toThrow("appointment_canceled_reason_text_check");
});

test("an absence ends on or after the day it starts", async () => {
  const ana = await memory.createAccount();
  await expect(
    memory.database
      .insertInto("absence")
      .values({ account_id: ana, starts_on: "2027-08-10", ends_on: "2027-08-09" })
      .execute(),
  ).rejects.toThrow("absence_day_check");
  await memory.database
    .insertInto("absence")
    .values({ account_id: ana, starts_on: "2027-08-10", ends_on: "2027-08-10" })
    .execute();
});

test("a team or vehicle an appointment uses can't be deleted; an Account that goes takes its links", async () => {
  const ana = await memory.createAccount();
  const fitters = await team("restricted-fitters", [ana]);
  const van = await vehicle("II-44-JJ");
  const id = await appointment("2027-06-07T09:00:00Z", "2027-06-07T10:00:00Z", {
    teamIds: [fitters],
    vehicleIds: [van],
    accountIds: [ana],
  });
  await expect(memory.database.deleteFrom("team").where("id", "=", fitters).execute()).rejects.toThrow(
    "appointment_team_team_id_fkey",
  );
  await expect(memory.database.deleteFrom("vehicle").where("id", "=", van).execute()).rejects.toThrow(
    "appointment_vehicle_vehicle_id_fkey",
  );
  await memory.deleteAccount(ana);
  expect(await memory.database.selectFrom("appointment_person").where("appointment_id", "=", id).execute()).toEqual([]);
  expect(await memory.database.selectFrom("team_member").where("team_id", "=", fitters).execute()).toEqual([]);
});

test("records whoever acts in the audit columns", async () => {
  const actor = await memory.createActor();
  const id = await inTransaction(async (transaction) => {
    await sql`select set_config('platform.actor', ${actor}, true)`.execute(transaction);
    return (
      await transaction.insertInto("team").values({ identifier: "audited" }).returning("id").executeTakeFirstOrThrow()
    ).id;
  });
  const row = await memory.database
    .selectFrom("team")
    .selectAll()
    .where("id", "=", id as string)
    .executeTakeFirstOrThrow();
  expect(row.created_by).toBe(actor);
  expect(row.last_updated_at).toBeNull();
});
