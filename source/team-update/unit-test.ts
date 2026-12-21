import { afterAll, beforeAll, expect, test } from "vitest";
import { createTeam } from "@sharadox/schedule-web-library/team-create";
import { listTeams } from "@sharadox/schedule-web-library/team-list";
import { updateTeam } from "@sharadox/schedule-web-library/team-update";
import { createTestScheduleDatabase } from "@sharadox/schedule-web-library/test-schedule-database";
import type { TestScheduleDatabase } from "@sharadox/schedule-web-library/test-schedule-database/type";

let memory: TestScheduleDatabase;
beforeAll(async () => {
  memory = await createTestScheduleDatabase();
});
afterAll(() => memory.close());

test("renames a team and puts its members to exactly those given", async () => {
  const [ana, rui, eva] = [await memory.createAccount(), await memory.createAccount(), await memory.createAccount()];
  const teamId = await createTeam(memory.database, { identifier: "fitters", memberIds: [ana, rui] });
  await updateTeam(memory.database, { teamId, identifier: "installers", memberIds: [rui, eva] });
  expect(await listTeams(memory.database)).toEqual([
    { id: teamId, identifier: "installers", memberIds: [rui, eva].sort() },
  ]);
  await updateTeam(memory.database, { teamId, memberIds: [] });
  await updateTeam(memory.database, { teamId });
  expect((await listTeams(memory.database))[0]!.memberIds).toEqual([]);
});

test("refuses a missing team, a bad or taken identifier and missing Accounts", async () => {
  const teamId = await createTeam(memory.database, { identifier: "drivers" });
  await createTeam(memory.database, { identifier: "sewers" });
  await expect(
    updateTeam(memory.database, { teamId: "0190f0b8-0000-7000-8000-000000000009", identifier: "x" }),
  ).rejects.toMatchObject({ reason: "team-missing" });
  await expect(updateTeam(memory.database, { teamId, identifier: "No" })).rejects.toMatchObject({
    reason: "identifier-invalid",
  });
  await expect(updateTeam(memory.database, { teamId, identifier: "sewers" })).rejects.toMatchObject({
    reason: "identifier-taken",
  });
  await expect(
    updateTeam(memory.database, { teamId, memberIds: ["0190f0b8-0000-7000-8000-000000000009"] }),
  ).rejects.toMatchObject({ reason: "account-missing" });
  await expect(updateTeam(memory.database, { teamId, memberIds: ["not-a-uuid"] })).rejects.toThrow("uuid");
});
