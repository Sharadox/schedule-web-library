import { afterAll, beforeAll, expect, test } from "vitest";
import { cancelAppointment } from "@sharadox/schedule-web-library/appointment-cancel";
import { chooseAppointmentSlot } from "@sharadox/schedule-web-library/appointment-slot-choose";
import { confirmAppointment } from "@sharadox/schedule-web-library/appointment-confirm";
import { createAppointment } from "@sharadox/schedule-web-library/appointment-create";
import { offerAppointmentSlots } from "@sharadox/schedule-web-library/appointment-slot-offer";
import { createTeam } from "@sharadox/schedule-web-library/team-create";
import { TEST_SCHEDULE_CONFIGURATION } from "@sharadox/schedule-web-library/test-schedule-configuration";
import { createTestScheduleDatabase } from "@sharadox/schedule-web-library/test-schedule-database";
import type { TestScheduleDatabase } from "@sharadox/schedule-web-library/test-schedule-database/type";
import type { ScheduleEvent, ScheduleOptions } from "@sharadox/schedule-web-library/schedule/type";

let memory: TestScheduleDatabase;
let fitters: string;
let clock = new Date("2027-03-01T00:00:00Z");
const events: ScheduleEvent["name"][] = [];
const options: ScheduleOptions = {
  configuration: TEST_SCHEDULE_CONFIGURATION,
  now: () => clock,
  onEvent: async ({ name }) => {
    events.push(name);
  },
};
const ADDRESS = "0190f0b8-0000-7000-8000-00000000000a";
const at = (start: string, end: string) => ({ startsAt: new Date(start), endsAt: new Date(end) });
const planned = (start: string, end: string, teamIds = [fitters]) =>
  createAppointment(memory.database, { addressId: ADDRESS, ...at(start, end), teamIds }, options);

beforeAll(async () => {
  memory = await createTestScheduleDatabase();
  fitters = await createTeam(memory.database, { identifier: "fitters", memberIds: [await memory.createAccount()] });
});
afterAll(() => memory.close());

test("offers slots around the night the clocks go forward; the client's choice confirms it", async () => {
  // Lisbon moves to summer time on 2027-03-28 (a Sunday): Friday's 09:00 is 09:00 UTC, Monday's is 08:00 UTC.
  const appointment = await planned("2027-03-24T09:00:00Z", "2027-03-24T11:00:00Z");
  events.length = 0;
  const offered = await offerAppointmentSlots(
    memory.database,
    {
      appointmentId: appointment.id,
      slots: [at("2027-03-29T08:00:00Z", "2027-03-29T10:00:00Z"), at("2027-03-26T09:00:00Z", "2027-03-26T11:00:00Z")],
    },
    options,
  );
  expect(offered.state).toBe("tentative");
  expect(offered.startsAt.toISOString()).toBe("2027-03-26T09:00:00.000Z");
  expect(events).toEqual(["appointment-slots-offered"]);
  // Monday 07:30 UTC is 08:30 in Lisbon: before working hours.
  await expect(
    offerAppointmentSlots(
      memory.database,
      { appointmentId: appointment.id, slots: [at("2027-03-29T07:30:00Z", "2027-03-29T09:30:00Z")] },
      options,
    ),
  ).rejects.toMatchObject({ conflicts: [{ kind: "working-hours" }] });
  events.length = 0;
  const monday = offered.slots[1]!;
  const chosen = await chooseAppointmentSlot(
    memory.database,
    { appointmentId: appointment.id, slotId: monday.id },
    options,
  );
  expect(chosen).toMatchObject({ state: "confirmed", startsAt: monday.startsAt, endsAt: monday.endsAt });
  expect(chosen.slots.map(({ chosen }) => chosen)).toEqual([false, true]);
  expect(chosen.confirmedAt).toBeInstanceOf(Date);
  expect(events).toEqual(["appointment-slot-chosen", "appointment-confirmed"]);
  await expect(
    chooseAppointmentSlot(memory.database, { appointmentId: appointment.id, slotId: monday.id }, options),
  ).rejects.toMatchObject({ reason: "appointment-not-tentative" });
});

test("offering again replaces the slots, the choice and the confirmation", async () => {
  const appointment = await planned("2027-04-05T09:00:00Z", "2027-04-05T11:00:00Z");
  await confirmAppointment(memory.database, appointment.id, options);
  const offered = await offerAppointmentSlots(
    memory.database,
    { appointmentId: appointment.id, slots: [at("2027-04-06T09:00:00Z", "2027-04-06T11:00:00Z")] },
    options,
  );
  expect([offered.state, offered.confirmedAt, offered.slots.length]).toEqual(["tentative", null, 1]);
  const again = await offerAppointmentSlots(
    memory.database,
    {
      appointmentId: appointment.id,
      slots: [at("2027-04-07T09:00:00Z", "2027-04-07T11:00:00Z"), at("2027-04-07T13:00:00Z", "2027-04-07T15:00:00Z")],
    },
    options,
  );
  expect(again.slots.map(({ startsAt }) => startsAt.toISOString())).toEqual([
    "2027-04-07T09:00:00.000Z",
    "2027-04-07T13:00:00.000Z",
  ]);
});

test("refuses slots that aren't valid, in the past, taken, or for a closed appointment", async () => {
  const appointment = await planned("2027-05-03T09:00:00Z", "2027-05-03T11:00:00Z");
  const offer = (slots: ReturnType<typeof at>[], outsideWorkingHours?: boolean) =>
    offerAppointmentSlots(memory.database, { appointmentId: appointment.id, slots, outsideWorkingHours }, options);
  const slot = at("2027-05-04T09:00:00Z", "2027-05-04T11:00:00Z");
  await expect(offer([])).rejects.toMatchObject({ reason: "slots-invalid" });
  await expect(offer([slot, slot])).rejects.toMatchObject({ reason: "slots-invalid" });
  await expect(
    offer(Array.from({ length: 11 }, (_, day) => at(`2027-05-${10 + day}T09:00:00Z`, `2027-05-${10 + day}T10:00:00Z`))),
  ).rejects.toMatchObject({
    reason: "slots-invalid",
  });
  await expect(offer([at("2027-05-04T11:00:00Z", "2027-05-04T09:00:00Z")])).rejects.toMatchObject({
    reason: "slots-invalid",
  });
  await expect(offer([at("2027-02-01T09:00:00Z", "2027-02-01T11:00:00Z")])).rejects.toMatchObject({
    reason: "time-past",
  });
  const other = await planned("2027-05-04T10:00:00Z", "2027-05-04T12:00:00Z");
  await expect(offer([slot, at("2027-05-05T10:00:00Z", "2027-05-05T12:00:00Z")])).rejects.toMatchObject({
    reason: "appointment-conflict",
    conflicts: [
      { kind: "team", teamId: fitters, appointmentId: other.id },
      { kind: "person", appointmentId: other.id },
    ],
  });
  // Two Saturday slots: one working-hours conflict.
  await expect(
    offer([at("2027-05-08T09:00:00Z", "2027-05-08T11:00:00Z"), at("2027-05-08T13:00:00Z", "2027-05-08T15:00:00Z")]),
  ).rejects.toMatchObject({
    conflicts: [{ kind: "working-hours" }],
  });
  // Outside working hours when told: a Saturday.
  expect((await offer([at("2027-05-08T09:00:00Z", "2027-05-08T11:00:00Z")], true)).state).toBe("tentative");
  await cancelAppointment(memory.database, { appointmentId: appointment.id, reason: "Client away." }, options);
  await expect(offer([slot])).rejects.toMatchObject({ reason: "appointment-closed" });
  await expect(
    offerAppointmentSlots(
      memory.database,
      { appointmentId: "0190f0b8-0000-7000-8000-000000000009", slots: [slot] },
      options,
    ),
  ).rejects.toMatchObject({ reason: "appointment-missing" });
});

test("a choice is refused for a missing or past slot, or once the time was taken", async () => {
  const appointment = await planned("2027-06-07T09:00:00Z", "2027-06-07T11:00:00Z");
  const offered = await offerAppointmentSlots(
    memory.database,
    {
      appointmentId: appointment.id,
      slots: [at("2027-06-08T09:00:00Z", "2027-06-08T11:00:00Z"), at("2027-06-09T09:00:00Z", "2027-06-09T11:00:00Z")],
    },
    options,
  );
  const choose = (slotId: string) =>
    chooseAppointmentSlot(memory.database, { appointmentId: appointment.id, slotId }, options);
  await expect(choose("0190f0b8-0000-7000-8000-000000000009")).rejects.toMatchObject({ reason: "slot-missing" });
  await planned("2027-06-08T10:00:00Z", "2027-06-08T11:00:00Z");
  await expect(choose(offered.slots[0]!.id)).rejects.toMatchObject({ reason: "appointment-conflict" });
  clock = new Date("2027-06-09T09:30:00Z");
  await expect(choose(offered.slots[1]!.id)).rejects.toMatchObject({ reason: "time-past" });
  clock = new Date("2027-03-01T00:00:00Z");
  expect((await choose(offered.slots[1]!.id)).state).toBe("confirmed");
});

test("uses the real clock unless given one", async () => {
  const real: ScheduleOptions = {
    configuration: {
      ...TEST_SCHEDULE_CONFIGURATION,
      workdays: ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"],
      hours: ["00:00", "23:59"],
    },
  };
  const appointment = await createAppointment(
    memory.database,
    { addressId: ADDRESS, ...at("2027-07-01T09:00:00Z", "2027-07-01T10:00:00Z") },
    real,
  );
  await expect(
    offerAppointmentSlots(
      memory.database,
      { appointmentId: appointment.id, slots: [at("2020-01-01T09:00:00Z", "2020-01-01T10:00:00Z")] },
      real,
    ),
  ).rejects.toMatchObject({ reason: "time-past" });
  const offered = await offerAppointmentSlots(
    memory.database,
    { appointmentId: appointment.id, slots: [at("2099-01-01T09:00:00Z", "2099-01-01T10:00:00Z")] },
    real,
  );
  expect(
    (
      await chooseAppointmentSlot(
        memory.database,
        { appointmentId: appointment.id, slotId: offered.slots[0]!.id },
        real,
      )
    ).state,
  ).toBe("confirmed");
});
