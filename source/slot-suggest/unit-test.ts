import { afterAll, beforeAll, expect, test } from "vitest";
import { createAbsence } from "@sharadox/schedule-web-library/absence-create";
import { createAppointment } from "@sharadox/schedule-web-library/appointment-create";
import { suggestSlots } from "@sharadox/schedule-web-library/slot-suggest";
import { createTeam } from "@sharadox/schedule-web-library/team-create";
import { createVehicle } from "@sharadox/schedule-web-library/vehicle-create";
import { deleteVehicle } from "@sharadox/schedule-web-library/vehicle-delete";
import { TEST_SCHEDULE_CONFIGURATION } from "@sharadox/schedule-web-library/test-schedule-configuration";
import { createTestScheduleDatabase } from "@sharadox/schedule-web-library/test-schedule-database";
import type { TestScheduleDatabase } from "@sharadox/schedule-web-library/test-schedule-database/type";
import type { ScheduleOptions, TimeSpan } from "@sharadox/schedule-web-library/schedule/type";

let memory: TestScheduleDatabase;
let ana: string;
let fitters: string;
let van: string;
const ADDRESS = "0190f0b8-0000-7000-8000-00000000000a";
const options = (now: string, configuration = TEST_SCHEDULE_CONFIGURATION): ScheduleOptions => ({
  configuration,
  now: () => new Date(now),
});
const show = (slots: TimeSpan[]) =>
  slots.map(({ startsAt, endsAt }) => `${startsAt.toISOString()}/${endsAt.toISOString()}`);

beforeAll(async () => {
  memory = await createTestScheduleDatabase();
  ana = await memory.createAccount();
  fitters = await createTeam(memory.database, { identifier: "fitters", memberIds: [ana] });
  van = await createVehicle(memory.database, { name: "Van", plate: "AA-00-BB" });
});
afterAll(() => memory.close());

test("offers the next free working slots, skipping what is booked, the past and days off", async () => {
  // Friday 2027-01-08, 10:30 in Lisbon (UTC in winter): the 09:00 slot has started.
  await createAppointment(
    memory.database,
    {
      addressId: ADDRESS,
      startsAt: new Date("2027-01-08T13:00:00Z"),
      endsAt: new Date("2027-01-08T14:00:00Z"),
      teamIds: [fitters],
    },
    options("2027-01-01T00:00:00Z"),
  );
  const slots = await suggestSlots(memory.database, { teamIds: [fitters] }, options("2027-01-08T10:30:00Z"));
  // 11:00–13:00 is free (back to back), 13:00–15:00 overlaps, 15:00–17:00 is free; then Monday.
  expect(show(slots)).toEqual([
    "2027-01-08T11:00:00.000Z/2027-01-08T13:00:00.000Z",
    "2027-01-08T15:00:00.000Z/2027-01-08T17:00:00.000Z",
    "2027-01-11T09:00:00.000Z/2027-01-11T11:00:00.000Z",
  ]);
});

test("steps the wall clock across the night the clocks go forward and back", async () => {
  const everyDay = {
    ...TEST_SCHEDULE_CONFIGURATION,
    workdays: [...TEST_SCHEDULE_CONFIGURATION.workdays, "saturday", "sunday"] as const,
    hours: ["09:00", "13:00"] as const,
  };
  // Saturday 27 March: 09:00 and 11:00 are UTC; Sunday 28 March (summer time) they are an hour earlier in UTC.
  expect(
    show(
      await suggestSlots(memory.database, { vehicleIds: [van], count: 4 }, options("2027-03-27T00:00:00Z", everyDay)),
    ),
  ).toEqual([
    "2027-03-27T09:00:00.000Z/2027-03-27T11:00:00.000Z",
    "2027-03-27T11:00:00.000Z/2027-03-27T13:00:00.000Z",
    "2027-03-28T08:00:00.000Z/2027-03-28T10:00:00.000Z",
    "2027-03-28T10:00:00.000Z/2027-03-28T12:00:00.000Z",
  ]);
  // Sunday 31 October goes back to winter time: 09:00 is 09:00 UTC again.
  expect(
    show(
      await suggestSlots(memory.database, { count: 3, durationMinutes: 60 }, options("2027-10-30T10:30:00Z", everyDay)),
    ),
  ).toEqual([
    "2027-10-31T09:00:00.000Z/2027-10-31T10:00:00.000Z",
    "2027-10-31T11:00:00.000Z/2027-10-31T12:00:00.000Z",
    "2027-11-01T09:00:00.000Z/2027-11-01T10:00:00.000Z",
  ]);
  // A day ending late: the step past midnight ends it.
  const late = { ...everyDay, hours: ["22:00", "23:59"] as const };
  expect(
    show(await suggestSlots(memory.database, { count: 2, durationMinutes: 60 }, options("2027-01-04T00:00:00Z", late))),
  ).toEqual(["2027-01-04T22:00:00.000Z/2027-01-04T23:00:00.000Z", "2027-01-05T22:00:00.000Z/2027-01-05T23:00:00.000Z"]);
});

test("skips the days of anyone's absence, and starts no earlier than asked", async () => {
  await createAbsence(memory.database, { accountId: ana, startsOn: "2027-02-01", endsOn: "2027-02-02" });
  const slots = await suggestSlots(
    memory.database,
    { accountIds: [ana], count: 1, from: new Date("2027-02-01T00:00:00Z") },
    options("2027-01-15T00:00:00Z"),
  );
  expect(show(slots)).toEqual(["2027-02-03T09:00:00.000Z/2027-02-03T11:00:00.000Z"]);
});

test("finds nothing for a retired vehicle, a slot longer than the day, or past the days looked at", async () => {
  const old = await createVehicle(memory.database, { name: "Old", plate: "OLD-1" });
  await createAppointment(
    memory.database,
    {
      addressId: ADDRESS,
      startsAt: new Date("2027-01-04T09:00:00Z"),
      endsAt: new Date("2027-01-04T10:00:00Z"),
      vehicleIds: [old],
    },
    options("2027-01-01T00:00:00Z"),
  );
  await deleteVehicle(memory.database, old);
  expect(await suggestSlots(memory.database, { vehicleIds: [old] }, options("2027-01-01T00:00:00Z"))).toEqual([]);
  expect(await suggestSlots(memory.database, { durationMinutes: 600 }, options("2027-01-01T00:00:00Z"))).toEqual([]);
  // Saturday and Sunday only.
  expect(await suggestSlots(memory.database, { days: 2 }, options("2027-01-09T00:00:00Z"))).toEqual([]);
  await expect(suggestSlots(memory.database, { days: 400 }, options("2027-01-09T00:00:00Z"))).rejects.toMatchObject({
    reason: "time-invalid",
  });
  await expect(
    suggestSlots(memory.database, { durationMinutes: 0 }, options("2027-01-09T00:00:00Z")),
  ).rejects.toMatchObject({
    reason: "time-invalid",
  });
});

test("uses the real clock unless given one", async () => {
  const slots = await suggestSlots(memory.database, { count: 1 }, { configuration: TEST_SCHEDULE_CONFIGURATION });
  expect(slots[0]!.startsAt.getTime()).toBeGreaterThan(Date.now());
});
