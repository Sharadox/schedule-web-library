import { afterAll, beforeAll, expect, test } from "vitest";
import { createAbsence } from "@sharadox/schedule-web-library/absence-create";
import { deleteAbsence } from "@sharadox/schedule-web-library/absence-delete";
import { listAbsences } from "@sharadox/schedule-web-library/absence-list";
import { updateAbsence } from "@sharadox/schedule-web-library/absence-update";
import { createTestScheduleDatabase } from "@sharadox/schedule-web-library/test-schedule-database";
import type { TestScheduleDatabase } from "@sharadox/schedule-web-library/test-schedule-database/type";

let memory: TestScheduleDatabase;
beforeAll(async () => {
  memory = await createTestScheduleDatabase();
});
afterAll(() => memory.close());
const MISSING = "0190f0b8-0000-7000-8000-000000000009";

test("records, lists, moves and deletes absences", async () => {
  const [ana, rui] = [await memory.createAccount(), await memory.createAccount()];
  const summer = await createAbsence(memory.database, { accountId: ana, startsOn: "2027-08-02", endsOn: "2027-08-13" });
  const christmas = await createAbsence(memory.database, {
    accountId: rui,
    startsOn: "2027-12-24",
    endsOn: "2027-12-26",
  });
  expect(await listAbsences(memory.database)).toEqual([
    { id: summer, accountId: ana, startsOn: "2027-08-02", endsOn: "2027-08-13" },
    { id: christmas, accountId: rui, startsOn: "2027-12-24", endsOn: "2027-12-26" },
  ]);
  expect((await listAbsences(memory.database, { from: "2027-08-13", to: "2027-08-13" })).map(({ id }) => id)).toEqual([
    summer,
  ]);
  expect(await listAbsences(memory.database, { from: "2027-08-14", to: "2027-12-23" })).toEqual([]);
  expect((await listAbsences(memory.database, { accountIds: [rui] })).map(({ id }) => id)).toEqual([christmas]);
  expect(await listAbsences(memory.database, { accountIds: [] })).toEqual([]);
  await updateAbsence(memory.database, { absenceId: summer, startsOn: "2027-08-09", endsOn: "2027-08-20" });
  expect((await listAbsences(memory.database, { accountIds: [ana] }))[0]).toMatchObject({ endsOn: "2027-08-20" });
  await deleteAbsence(memory.database, summer);
  expect((await listAbsences(memory.database)).map(({ id }) => id)).toEqual([christmas]);
});

test("refuses bad days, missing Accounts and missing absences", async () => {
  const ana = await memory.createAccount();
  await expect(
    createAbsence(memory.database, { accountId: ana, startsOn: "2027-08-02", endsOn: "2027-08-01" }),
  ).rejects.toMatchObject({ reason: "absence-invalid" });
  await expect(
    createAbsence(memory.database, { accountId: MISSING, startsOn: "2027-08-02", endsOn: "2027-08-02" }),
  ).rejects.toMatchObject({ reason: "account-missing" });
  await expect(
    createAbsence(memory.database, { accountId: "nope", startsOn: "2027-08-02", endsOn: "2027-08-02" }),
  ).rejects.toThrow("uuid");
  await expect(
    updateAbsence(memory.database, { absenceId: MISSING, startsOn: "2027-08-02", endsOn: "2027-08-02" }),
  ).rejects.toMatchObject({ reason: "absence-missing" });
  await expect(deleteAbsence(memory.database, MISSING)).rejects.toMatchObject({ reason: "absence-missing" });
});
