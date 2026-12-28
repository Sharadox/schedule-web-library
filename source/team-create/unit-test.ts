import { afterAll, beforeAll, expect, test } from "vitest";
import { createTeam } from "@sharadox/schedule-web-library/team-create";
import { listTeams } from "@sharadox/schedule-web-library/team-list";
import { createTestScheduleDatabase } from "@sharadox/schedule-web-library/test-schedule-database";
import type { TestScheduleDatabase } from "@sharadox/schedule-web-library/test-schedule-database/type";

let memory: TestScheduleDatabase;
beforeAll(async () => {
  memory = await createTestScheduleDatabase();
});
afterAll(() => memory.close());

test("creates teams with their members, listed by identifier", async () => {
  const [ana, rui] = [await memory.createAccount(), await memory.createAccount()];
  const fitters = await createTeam(memory.database, { identifier: "fitters", memberIds: [ana, rui, ana] });
  const drivers = await createTeam(memory.database, { identifier: "drivers" });
  expect(await listTeams(memory.database)).toEqual([
    { id: drivers, identifier: "drivers", memberIds: [] },
    { id: fitters, identifier: "fitters", memberIds: [ana, rui].sort() },
  ]);
});

test("refuses an identifier that isn't kebab-case or is taken, and Accounts that don't exist", async () => {
  await expect(createTeam(memory.database, { identifier: "Fitters" })).rejects.toMatchObject({
    reason: "identifier-invalid",
  });
  await expect(createTeam(memory.database, { identifier: "a".repeat(65) })).rejects.toMatchObject({
    reason: "identifier-invalid",
  });
  await createTeam(memory.database, { identifier: "upholsterers" });
  await expect(createTeam(memory.database, { identifier: "upholsterers" })).rejects.toMatchObject({
    reason: "identifier-taken",
  });
  await expect(
    createTeam(memory.database, { identifier: "ghosts", memberIds: ["0190f0b8-0000-7000-8000-000000000009"] }),
  ).rejects.toMatchObject({ reason: "account-missing" });
});

test("passes on what isn't a refusal", async () => {
  await expect(createTeam(memory.database, { identifier: "broken", memberIds: ["not-a-uuid"] })).rejects.toThrow(
    "invalid input syntax for type uuid",
  );
});
