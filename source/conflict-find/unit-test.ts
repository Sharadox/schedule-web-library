import { afterAll, beforeAll, expect, test } from "vitest";
import { createAbsence } from "@sharadox/schedule-web-library/absence-create";
import { createAppointment } from "@sharadox/schedule-web-library/appointment-create";
import { findConflicts } from "@sharadox/schedule-web-library/conflict-find";
import { createTeam } from "@sharadox/schedule-web-library/team-create";
import { TEST_SCHEDULE_CONFIGURATION } from "@sharadox/schedule-web-library/test-schedule-configuration";
import { createTestScheduleDatabase } from "@sharadox/schedule-web-library/test-schedule-database";
import type { TestScheduleDatabase } from "@sharadox/schedule-web-library/test-schedule-database/type";

let memory: TestScheduleDatabase;
const ADDRESS = "0190f0b8-0000-7000-8000-00000000000a";
const at = (start: string, end: string) => ({ startsAt: new Date(start), endsAt: new Date(end) });
let ana: string;
let fitters: string;
let sewers: string;
let booked: string;

beforeAll(async () => {
  memory = await createTestScheduleDatabase();
  ana = await memory.createAccount();
  fitters = await createTeam(memory.database, { identifier: "fitters", memberIds: [ana] });
  sewers = await createTeam(memory.database, { identifier: "sewers", memberIds: [ana] });
  booked = (
    await createAppointment(
      memory.database,
      { addressId: ADDRESS, ...at("2027-01-04T09:00:00Z", "2027-01-04T11:00:00Z"), teamIds: [fitters] },
      { configuration: TEST_SCHEDULE_CONFIGURATION },
    )
  ).id;
});
afterAll(() => memory.close());

test("a person in two teams can't be in both teams' visits at once", async () => {
  expect(
    await findConflicts(
      memory.database,
      { ...at("2027-01-04T10:00:00Z", "2027-01-04T12:00:00Z"), teamIds: [sewers] },
      TEST_SCHEDULE_CONFIGURATION,
    ),
  ).toEqual([{ kind: "person", accountId: ana, appointmentId: booked }]);
});

test("back to back, the moved appointment itself and nothing booked are no conflict", async () => {
  expect(
    await findConflicts(
      memory.database,
      { ...at("2027-01-04T11:00:00Z", "2027-01-04T13:00:00Z"), teamIds: [fitters] },
      TEST_SCHEDULE_CONFIGURATION,
    ),
  ).toEqual([]);
  expect(
    await findConflicts(
      memory.database,
      { ...at("2027-01-04T10:00:00Z", "2027-01-04T12:00:00Z"), teamIds: [fitters], exceptAppointmentId: booked },
      TEST_SCHEDULE_CONFIGURATION,
    ),
  ).toEqual([]);
  expect(
    await findConflicts(
      memory.database,
      at("2027-01-04T10:00:00Z", "2027-01-04T12:00:00Z"),
      TEST_SCHEDULE_CONFIGURATION,
    ),
  ).toEqual([]);
});

test("an absence counts on the company's days: a visit ending at midnight there doesn't touch the next day", async () => {
  await createAbsence(memory.database, { accountId: ana, startsOn: "2027-07-06", endsOn: "2027-07-06" });
  // Summer: midnight in Lisbon is 23:00 UTC the day before.
  const lateMonday = { ...at("2027-07-05T21:00:00Z", "2027-07-05T23:00:00Z"), accountIds: [ana], workingHours: false };
  expect(await findConflicts(memory.database, lateMonday, TEST_SCHEDULE_CONFIGURATION)).toEqual([]);
  const pastMidnight = { ...lateMonday, endsAt: new Date("2027-07-05T23:30:00Z") };
  expect(await findConflicts(memory.database, pastMidnight, TEST_SCHEDULE_CONFIGURATION)).toEqual([
    { kind: "absence", accountId: ana, absenceId: expect.any(String) },
  ]);
});
