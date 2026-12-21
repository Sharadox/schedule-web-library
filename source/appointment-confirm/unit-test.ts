import { afterAll, beforeAll, expect, test } from "vitest";
import { cancelAppointment } from "@sharadox/schedule-web-library/appointment-cancel";
import { confirmAppointment } from "@sharadox/schedule-web-library/appointment-confirm";
import { createAppointment } from "@sharadox/schedule-web-library/appointment-create";
import { finishAppointment } from "@sharadox/schedule-web-library/appointment-finish";
import { createVehicle } from "@sharadox/schedule-web-library/vehicle-create";
import { TEST_SCHEDULE_CONFIGURATION } from "@sharadox/schedule-web-library/test-schedule-configuration";
import { createTestScheduleDatabase } from "@sharadox/schedule-web-library/test-schedule-database";
import type { TestScheduleDatabase } from "@sharadox/schedule-web-library/test-schedule-database/type";
import type { ScheduleEvent, ScheduleOptions } from "@sharadox/schedule-web-library/schedule/type";

let memory: TestScheduleDatabase;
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
let day = 4;
/** A planned appointment on the next weekday of January 2027, with the van. */
async function planned() {
  while ([2, 3, 9, 10, 16, 17, 23, 24, 30, 31].includes(day)) day += 1;
  const date = `2027-01-${String(day++).padStart(2, "0")}`;
  return createAppointment(
    memory.database,
    {
      addressId: ADDRESS,
      startsAt: new Date(`${date}T09:00:00Z`),
      endsAt: new Date(`${date}T11:00:00Z`),
      vehicleIds: [van],
    },
    options,
  );
}

beforeAll(async () => {
  memory = await createTestScheduleDatabase();
  van = await createVehicle(memory.database, { name: "Van", plate: "AA-00-BB" });
});
afterAll(() => memory.close());

test("confirms, then finishes, telling the application each time", async () => {
  const { id } = await planned();
  events.length = 0;
  expect((await confirmAppointment(memory.database, id, options)).state).toBe("confirmed");
  await expect(confirmAppointment(memory.database, id, options)).rejects.toMatchObject({
    reason: "appointment-confirmed",
  });
  const done = await finishAppointment(memory.database, id, options);
  expect([done.state, done.doneAt instanceof Date]).toEqual(["done", true]);
  expect(events).toEqual(["appointment-confirmed", "appointment-finished"]);
  await expect(confirmAppointment(memory.database, id, options)).rejects.toMatchObject({
    reason: "appointment-closed",
  });
  await expect(
    cancelAppointment(memory.database, { appointmentId: id, reason: "Late" }, options),
  ).rejects.toMatchObject({
    reason: "appointment-closed",
  });
});

test("finishes only a confirmed appointment", async () => {
  const { id } = await planned();
  await expect(finishAppointment(memory.database, id, options)).rejects.toMatchObject({
    reason: "appointment-not-confirmed",
  });
  await expect(finishAppointment(memory.database, MISSING, options)).rejects.toMatchObject({
    reason: "appointment-missing",
  });
  const tentative = await createAppointment(
    memory.database,
    {
      addressId: ADDRESS,
      slots: [{ startsAt: new Date("2027-02-01T09:00:00Z"), endsAt: new Date("2027-02-01T11:00:00Z") }],
    },
    options,
  );
  await expect(finishAppointment(memory.database, tentative.id, options)).rejects.toMatchObject({
    reason: "appointment-tentative",
  });
  await expect(confirmAppointment(memory.database, tentative.id, options)).rejects.toMatchObject({
    reason: "appointment-tentative",
  });
});

test("cancels with a reason, freeing what it booked", async () => {
  const first = await planned();
  events.length = 0;
  const canceled = await cancelAppointment(
    memory.database,
    { appointmentId: first.id, reason: "  The client is away.  " },
    options,
  );
  expect([canceled.state, canceled.canceledReason, canceled.canceledAt instanceof Date]).toEqual([
    "canceled",
    "The client is away.",
    true,
  ]);
  expect(events).toEqual(["appointment-canceled"]);
  await createAppointment(
    memory.database,
    { addressId: ADDRESS, startsAt: first.startsAt, endsAt: first.endsAt, vehicleIds: [van] },
    options,
  );
  await expect(finishAppointment(memory.database, first.id, options)).rejects.toMatchObject({
    reason: "appointment-closed",
  });
  for (const reason of [" ", "a".repeat(2001)]) {
    await expect(
      cancelAppointment(memory.database, { appointmentId: first.id, reason }, options),
    ).rejects.toMatchObject({
      reason: "reason-invalid",
    });
  }
});
