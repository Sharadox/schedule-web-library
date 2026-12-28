import { afterAll, beforeAll, expect, test } from "vitest";
import { createAppointment } from "@sharadox/schedule-web-library/appointment-create";
import { createAbsence } from "@sharadox/schedule-web-library/absence-create";
import { createTeam } from "@sharadox/schedule-web-library/team-create";
import { createVehicle } from "@sharadox/schedule-web-library/vehicle-create";
import { deleteVehicle } from "@sharadox/schedule-web-library/vehicle-delete";
import { TEST_SCHEDULE_CONFIGURATION } from "@sharadox/schedule-web-library/test-schedule-configuration";
import { createTestScheduleDatabase } from "@sharadox/schedule-web-library/test-schedule-database";
import type { TestScheduleDatabase } from "@sharadox/schedule-web-library/test-schedule-database/type";
import type { ScheduleEvent, ScheduleOptions } from "@sharadox/schedule-web-library/schedule/type";

let memory: TestScheduleDatabase;
let ana: string;
let rui: string;
let fitters: string;
let van: string;
const events: ScheduleEvent["name"][] = [];
const options: ScheduleOptions = {
  configuration: TEST_SCHEDULE_CONFIGURATION,
  now: () => new Date("2027-01-01T00:00:00Z"),
  onEvent: async ({ name }) => {
    events.push(name);
  },
};
const ADDRESS = "0190f0b8-0000-7000-8000-00000000000a";
const MISSING = "0190f0b8-0000-7000-8000-000000000009";
const at = (start: string, end: string) => ({ startsAt: new Date(start), endsAt: new Date(end) });

beforeAll(async () => {
  memory = await createTestScheduleDatabase();
  [ana, rui] = [await memory.createAccount(), await memory.createAccount()];
  fitters = await createTeam(memory.database, { identifier: "fitters", memberIds: [ana] });
  van = await createVehicle(memory.database, { name: "Van", plate: "AA-00-BB" });
});
afterAll(() => memory.close());

test("creates a planned appointment booking a team, people and a vehicle", async () => {
  events.length = 0;
  const appointment = await createAppointment(
    memory.database,
    {
      addressId: ADDRESS,
      ...at("2027-01-04T09:00:00Z", "2027-01-04T11:00:00Z"),
      teamIds: [fitters],
      accountIds: [rui],
      vehicleIds: [van],
    },
    options,
  );
  expect(appointment).toMatchObject({
    state: "planned",
    addressId: ADDRESS,
    teamIds: [fitters],
    accountIds: [rui],
    vehicleIds: [van],
    slots: [],
    canceledReason: null,
    confirmedAt: null,
    sequence: 0,
  });
  expect(events).toEqual(["appointment-created"]);
});

test("refuses a time that overlaps what it books, with every conflict", async () => {
  const refusal = createAppointment(
    memory.database,
    { addressId: ADDRESS, ...at("2027-01-04T10:00:00Z", "2027-01-04T12:00:00Z"), accountIds: [ana], vehicleIds: [van] },
    options,
  );
  await expect(refusal).rejects.toMatchObject({
    reason: "appointment-conflict",
    conflicts: [
      { kind: "person", accountId: ana },
      { kind: "vehicle", vehicleId: van },
    ],
  });
});

test("refuses a time outside working hours unless told, and an absence always", async () => {
  const evening = at("2027-01-05T18:00:00Z", "2027-01-05T19:00:00Z");
  await expect(createAppointment(memory.database, { addressId: ADDRESS, ...evening }, options)).rejects.toMatchObject({
    conflicts: [{ kind: "working-hours" }],
  });
  const late = await createAppointment(
    memory.database,
    { addressId: ADDRESS, ...evening, outsideWorkingHours: true },
    options,
  );
  expect(late.state).toBe("planned");
  await createAbsence(memory.database, { accountId: ana, startsOn: "2027-01-06", endsOn: "2027-01-06" });
  await expect(
    createAppointment(
      memory.database,
      { addressId: ADDRESS, ...at("2027-01-06T09:00:00Z", "2027-01-06T10:00:00Z"), teamIds: [fitters] },
      options,
    ),
  ).rejects.toMatchObject({ conflicts: [{ kind: "absence", accountId: ana }] });
});

test("refuses a retired vehicle, missing things and bad times", async () => {
  const old = await createVehicle(memory.database, { name: "Old Van", plate: "OLD-01" });
  await createAppointment(
    memory.database,
    { addressId: ADDRESS, ...at("2027-01-07T09:00:00Z", "2027-01-07T10:00:00Z"), vehicleIds: [old] },
    options,
  );
  expect(await deleteVehicle(memory.database, old)).toEqual({ outcome: "retired" });
  await expect(
    createAppointment(
      memory.database,
      { addressId: ADDRESS, ...at("2027-01-08T09:00:00Z", "2027-01-08T10:00:00Z"), vehicleIds: [old] },
      options,
    ),
  ).rejects.toMatchObject({ conflicts: [{ kind: "vehicle-retired", vehicleId: old }] });
  const friday = at("2027-01-08T11:00:00Z", "2027-01-08T12:00:00Z");
  await expect(
    createAppointment(memory.database, { addressId: ADDRESS, ...friday, teamIds: [MISSING] }, options),
  ).rejects.toMatchObject({
    reason: "team-missing",
  });
  await expect(
    createAppointment(memory.database, { addressId: ADDRESS, ...friday, vehicleIds: [MISSING] }, options),
  ).rejects.toMatchObject({
    reason: "vehicle-missing",
  });
  await expect(
    createAppointment(memory.database, { addressId: ADDRESS, ...friday, accountIds: [MISSING] }, options),
  ).rejects.toMatchObject({
    reason: "account-missing",
  });
  await expect(
    createAppointment(
      memory.database,
      { addressId: ADDRESS, ...at("2027-01-08T12:00:00Z", "2027-01-08T11:00:00Z") },
      options,
    ),
  ).rejects.toMatchObject({ reason: "time-invalid" });
  await expect(createAppointment(memory.database, { addressId: "nope", ...friday }, options)).rejects.toThrow("uuid");
});

test("creates a tentative appointment from slots, booking nothing until one is chosen", async () => {
  events.length = 0;
  const slots = [
    at("2027-01-12T14:00:00Z", "2027-01-12T16:00:00Z"),
    at("2027-01-11T09:00:00Z", "2027-01-11T11:00:00Z"),
  ];
  const appointment = await createAppointment(
    memory.database,
    { addressId: ADDRESS, slots, teamIds: [fitters] },
    options,
  );
  expect(appointment.state).toBe("tentative");
  expect(appointment.startsAt.toISOString()).toBe("2027-01-11T09:00:00.000Z");
  expect(appointment.slots.map(({ startsAt, chosen }) => [startsAt.toISOString(), chosen])).toEqual([
    ["2027-01-11T09:00:00.000Z", false],
    ["2027-01-12T14:00:00.000Z", false],
  ]);
  expect(events).toEqual(["appointment-created", "appointment-slots-offered"]);
  // The same time is still free for the team.
  await createAppointment(
    memory.database,
    { addressId: ADDRESS, ...at("2027-01-11T09:00:00Z", "2027-01-11T11:00:00Z"), teamIds: [fitters] },
    options,
  );
  await expect(createAppointment(memory.database, { addressId: ADDRESS, slots: [] }, options)).rejects.toMatchObject({
    reason: "slots-invalid",
  });
});

test("works without being told of events, and an event that throws undoes the change", async () => {
  const quiet = await createAppointment(
    memory.database,
    { addressId: ADDRESS, ...at("2027-01-13T09:00:00Z", "2027-01-13T10:00:00Z") },
    { configuration: TEST_SCHEDULE_CONFIGURATION },
  );
  expect(quiet.state).toBe("planned");
  const failing: ScheduleOptions = { ...options, onEvent: () => Promise.reject(new Error("email down")) };
  await expect(
    createAppointment(
      memory.database,
      { addressId: ADDRESS, ...at("2027-01-13T10:00:00Z", "2027-01-13T11:00:00Z"), vehicleIds: [van] },
      failing,
    ),
  ).rejects.toThrow("email down");
  await createAppointment(
    memory.database,
    { addressId: ADDRESS, ...at("2027-01-13T10:00:00Z", "2027-01-13T11:00:00Z"), vehicleIds: [van] },
    options,
  );
});
