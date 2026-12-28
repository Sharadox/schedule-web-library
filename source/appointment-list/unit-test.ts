import { afterAll, beforeAll, expect, test } from "vitest";
import { cancelAppointment } from "@sharadox/schedule-web-library/appointment-cancel";
import { createAppointment } from "@sharadox/schedule-web-library/appointment-create";
import { listAppointments } from "@sharadox/schedule-web-library/appointment-list";
import { readAppointment } from "@sharadox/schedule-web-library/appointment-read";
import { createTeam } from "@sharadox/schedule-web-library/team-create";
import { createVehicle } from "@sharadox/schedule-web-library/vehicle-create";
import { TEST_SCHEDULE_CONFIGURATION } from "@sharadox/schedule-web-library/test-schedule-configuration";
import { createTestScheduleDatabase } from "@sharadox/schedule-web-library/test-schedule-database";
import type { TestScheduleDatabase } from "@sharadox/schedule-web-library/test-schedule-database/type";
import type { ScheduleOptions } from "@sharadox/schedule-web-library/schedule/type";

let memory: TestScheduleDatabase;
const options: ScheduleOptions = {
  configuration: TEST_SCHEDULE_CONFIGURATION,
  now: () => new Date("2027-01-01T00:00:00Z"),
};
const ADDRESS = "0190f0b8-0000-7000-8000-00000000000a";
const at = (start: string, end: string) => ({ startsAt: new Date(start), endsAt: new Date(end) });
const ids = (list: { id: string }[]) => list.map(({ id }) => id);

let ana: string;
let fitters: string;
let van: string;
let first: string;
let second: string;
let third: string;
beforeAll(async () => {
  memory = await createTestScheduleDatabase();
  ana = await memory.createAccount();
  fitters = await createTeam(memory.database, { identifier: "fitters", memberIds: [ana] });
  van = await createVehicle(memory.database, { name: "Van", plate: "AA-00-BB" });
  first = (
    await createAppointment(
      memory.database,
      { addressId: ADDRESS, ...at("2027-01-04T09:00:00Z", "2027-01-04T11:00:00Z"), teamIds: [fitters] },
      options,
    )
  ).id;
  second = (
    await createAppointment(
      memory.database,
      { addressId: ADDRESS, ...at("2027-01-05T09:00:00Z", "2027-01-05T11:00:00Z"), vehicleIds: [van] },
      options,
    )
  ).id;
  third = (
    await createAppointment(
      memory.database,
      { addressId: ADDRESS, ...at("2027-01-11T09:00:00Z", "2027-01-11T11:00:00Z") },
      options,
    )
  ).id;
  await cancelAppointment(memory.database, { appointmentId: third, reason: "Moved." }, options);
});
afterAll(() => memory.close());

test("lists a time's appointments by start, filtered by team, person, vehicle or state", async () => {
  const week = { from: new Date("2027-01-04T00:00:00Z"), to: new Date("2027-01-11T00:00:00Z") };
  expect(ids(await listAppointments(memory.database, week))).toEqual([first, second]);
  expect(ids(await listAppointments(memory.database, { ...week, teamIds: [fitters] }))).toEqual([first]);
  expect(ids(await listAppointments(memory.database, { ...week, accountIds: [ana] }))).toEqual([first]);
  expect(ids(await listAppointments(memory.database, { ...week, vehicleIds: [van] }))).toEqual([second]);
  const month = { from: new Date("2027-01-01T00:00:00Z"), to: new Date("2027-02-01T00:00:00Z") };
  expect(ids(await listAppointments(memory.database, { ...month, states: ["canceled"] }))).toEqual([third]);
  // An appointment ending as the time starts isn't in it.
  expect(
    ids(
      await listAppointments(memory.database, {
        from: new Date("2027-01-04T11:00:00Z"),
        to: new Date("2027-01-05T09:00:00Z"),
      }),
    ),
  ).toEqual([]);
});

test("refuses a time that is empty, backwards or longer than 62 days", async () => {
  for (const [from, to] of [
    ["2027-01-04T00:00:00Z", "2027-01-04T00:00:00Z"],
    ["2027-01-05T00:00:00Z", "2027-01-04T00:00:00Z"],
    ["2027-01-01T00:00:00Z", "2027-03-05T00:00:00Z"],
  ]) {
    await expect(listAppointments(memory.database, { from: new Date(from!), to: new Date(to!) })).rejects.toMatchObject(
      {
        reason: "time-invalid",
      },
    );
  }
});

test("reads one appointment, or null", async () => {
  expect((await readAppointment(memory.database, second))?.vehicleIds).toEqual([van]);
  expect(await readAppointment(memory.database, "0190f0b8-0000-7000-8000-000000000009")).toBeNull();
});
