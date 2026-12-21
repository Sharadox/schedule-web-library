import { afterAll, beforeAll, expect, test } from "vitest";
import { confirmAppointment } from "@sharadox/schedule-web-library/appointment-confirm";
import { createAppointment } from "@sharadox/schedule-web-library/appointment-create";
import { updateAppointment } from "@sharadox/schedule-web-library/appointment-update";
import { createTeam } from "@sharadox/schedule-web-library/team-create";
import { createVehicle } from "@sharadox/schedule-web-library/vehicle-create";
import { TEST_SCHEDULE_CONFIGURATION } from "@sharadox/schedule-web-library/test-schedule-configuration";
import { createTestScheduleDatabase } from "@sharadox/schedule-web-library/test-schedule-database";
import type { TestScheduleDatabase } from "@sharadox/schedule-web-library/test-schedule-database/type";
import type { ScheduleOptions } from "@sharadox/schedule-web-library/schedule/type";

let memory: TestScheduleDatabase;
let fitters: string;
let van: string;
const options: ScheduleOptions = {
  configuration: TEST_SCHEDULE_CONFIGURATION,
  now: () => new Date("2027-01-01T00:00:00Z"),
};
const ADDRESS = "0190f0b8-0000-7000-8000-00000000000a";
const OTHER_ADDRESS = "0190f0b8-0000-7000-8000-00000000000b";
const at = (start: string, end: string) => ({ startsAt: new Date(start), endsAt: new Date(end) });

beforeAll(async () => {
  memory = await createTestScheduleDatabase();
  fitters = await createTeam(memory.database, { identifier: "fitters", memberIds: [await memory.createAccount()] });
  van = await createVehicle(memory.database, { name: "Van", plate: "AA-00-BB" });
});
afterAll(() => memory.close());

test("moving a confirmed appointment takes its confirmation back; other changes keep it", async () => {
  const appointment = await createAppointment(
    memory.database,
    { addressId: ADDRESS, ...at("2027-01-04T09:00:00Z", "2027-01-04T11:00:00Z"), teamIds: [fitters] },
    options,
  );
  await confirmAppointment(memory.database, appointment.id, options);
  const kept = await updateAppointment(
    memory.database,
    {
      appointmentId: appointment.id,
      addressId: OTHER_ADDRESS,
      vehicleIds: [van],
      ...at("2027-01-04T09:00:00Z", "2027-01-04T11:00:00Z"),
    },
    options,
  );
  expect([kept.state, kept.addressId, kept.vehicleIds]).toEqual(["confirmed", OTHER_ADDRESS, [van]]);
  const moved = await updateAppointment(
    memory.database,
    { appointmentId: appointment.id, ...at("2027-01-05T13:00:00Z", "2027-01-05T15:00:00Z") },
    options,
  );
  expect([moved.state, moved.startsAt.toISOString(), moved.teamIds]).toEqual([
    "planned",
    "2027-01-05T13:00:00.000Z",
    [fitters],
  ]);
  const person = await memory.createAccount();
  const changed = await updateAppointment(
    memory.database,
    { appointmentId: appointment.id, addressId: ADDRESS, teamIds: [], accountIds: [person] },
    options,
  );
  expect([changed.addressId, changed.teamIds, changed.accountIds, changed.startsAt.toISOString()]).toEqual([
    ADDRESS,
    [],
    [person],
    "2027-01-05T13:00:00.000Z",
  ]);
});

test("setting the time of a tentative appointment ends the wait; other changes keep it tentative", async () => {
  const appointment = await createAppointment(
    memory.database,
    { addressId: ADDRESS, slots: [at("2027-01-06T09:00:00Z", "2027-01-06T11:00:00Z")] },
    options,
  );
  // Its first slot's time is booked by someone else meanwhile: a tentative appointment books nothing, so no conflict.
  await createAppointment(
    memory.database,
    { addressId: ADDRESS, ...at("2027-01-06T09:00:00Z", "2027-01-06T11:00:00Z"), vehicleIds: [van] },
    options,
  );
  expect(
    (await updateAppointment(memory.database, { appointmentId: appointment.id, vehicleIds: [van] }, options)).state,
  ).toBe("tentative");
  await expect(
    updateAppointment(
      memory.database,
      { appointmentId: appointment.id, ...at("2027-01-06T09:00:00Z", "2027-01-06T11:00:00Z") },
      options,
    ),
  ).rejects.toMatchObject({ reason: "appointment-conflict", conflicts: [{ kind: "vehicle", vehicleId: van }] });
  const set = await updateAppointment(
    memory.database,
    { appointmentId: appointment.id, ...at("2027-01-06T19:00:00Z", "2027-01-06T20:00:00Z"), outsideWorkingHours: true },
    options,
  );
  expect([set.state, set.slots.length]).toEqual(["planned", 1]);
});

test("refuses half a time, a bad one and a missing appointment", async () => {
  const { id } = await createAppointment(
    memory.database,
    { addressId: ADDRESS, ...at("2027-01-07T09:00:00Z", "2027-01-07T11:00:00Z") },
    options,
  );
  await expect(
    updateAppointment(memory.database, { appointmentId: id, startsAt: new Date() }, options),
  ).rejects.toMatchObject({
    reason: "time-invalid",
  });
  await expect(
    updateAppointment(
      memory.database,
      { appointmentId: id, ...at("2027-01-07T11:00:00Z", "2027-01-07T09:00:00Z") },
      options,
    ),
  ).rejects.toMatchObject({ reason: "time-invalid" });
  await expect(
    updateAppointment(
      memory.database,
      { appointmentId: "0190f0b8-0000-7000-8000-000000000009", addressId: ADDRESS },
      options,
    ),
  ).rejects.toMatchObject({ reason: "appointment-missing" });
});
