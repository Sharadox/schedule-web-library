import { afterAll, beforeAll, expect, test } from "vitest";
import { createScheduleOperations } from "@sharadox/schedule-web-library/schedule-operation";
import { TEST_SCHEDULE_CONFIGURATION } from "@sharadox/schedule-web-library/test-schedule-configuration";
import { createTestScheduleDatabase } from "@sharadox/schedule-web-library/test-schedule-database";
import type { TestScheduleDatabase } from "@sharadox/schedule-web-library/test-schedule-database/type";
import type { ScheduleOperation } from "@sharadox/schedule-web-library/schedule-operation/type";

let memory: TestScheduleDatabase;
beforeAll(async () => {
  memory = await createTestScheduleDatabase();
});
afterAll(() => memory.close());

const operations = createScheduleOperations({
  configuration: TEST_SCHEDULE_CONFIGURATION,
  now: () => new Date("2027-01-01T00:00:00Z"),
});
const ADDRESS = "0190f0b8-0000-7000-8000-00000000000a";

/** Calls an operation as an API would: the JSON body parsed by its input, the answer checked by its output. */
async function call(name: keyof typeof operations, body: unknown) {
  const operation = operations[name] as unknown as ScheduleOperation;
  const answer = await operation.run(memory.database, operation.input.parse(body));
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- each answer has its own shape
  return operation.output.parse(answer) as any;
}

test("declares every operation once, named after its key, with its way and words", () => {
  expect(Object.keys(operations)).toEqual([
    "appointment-list",
    "appointment-read",
    "appointment-create",
    "appointment-update",
    "appointment-slot-suggest",
    "appointment-slot-offer",
    "appointment-slot-choose",
    "appointment-confirm",
    "appointment-cancel",
    "appointment-finish",
    "appointment-conflict-list",
    "team-list",
    "team-create",
    "team-update",
    "team-delete",
    "vehicle-list",
    "vehicle-create",
    "vehicle-update",
    "vehicle-delete",
    "absence-list",
    "absence-create",
    "absence-update",
    "absence-delete",
  ]);
  for (const [key, operation] of Object.entries(operations)) {
    expect(operation.name).toBe(key);
    expect(["create", "read", "write", "delete"]).toContain(operation.way);
    expect(operation.description.length).toBeGreaterThan(10);
  }
});

test("runs every operation as an agent would", async () => {
  const ana = await memory.createAccount();
  const { teamId } = await call("team-create", { identifier: "fitters", memberIds: [ana] });
  expect(await call("team-update", { teamId, identifier: "installers" })).toBeNull();
  const { vehicleId } = await call("vehicle-create", { name: "Van", plate: "aa-00-bb" });
  expect(await call("vehicle-update", { vehicleId, name: "Big Van", plate: "AA-00-BB" })).toBeNull();
  const { absenceId } = await call("absence-create", { accountId: ana, startsOn: "2027-01-06", endsOn: "2027-01-06" });
  expect(await call("absence-update", { absenceId, startsOn: "2027-01-07", endsOn: "2027-01-07" })).toBeNull();
  expect((await call("absence-list", { accountIds: [ana] })).items).toEqual([
    { id: absenceId, accountId: ana, startsOn: "2027-01-07", endsOn: "2027-01-07" },
  ]);
  expect((await call("team-list", {})).items).toEqual([{ id: teamId, identifier: "installers", memberIds: [ana] }]);
  expect((await call("vehicle-list", {})).items).toEqual([
    { id: vehicleId, name: "Big Van", plate: "AA-00-BB", retired: false },
  ]);

  // Lisbon's winter: +00:00. An offset is required.
  const planned = await call("appointment-create", {
    addressId: ADDRESS,
    startsAt: "2027-01-04T09:00:00+00:00",
    endsAt: "2027-01-04T11:00:00+00:00",
    teamIds: [teamId],
    vehicleIds: [vehicleId],
  });
  expect(planned.state).toBe("planned");
  expect(() =>
    operations["appointment-create"].input.parse({ addressId: ADDRESS, startsAt: "2027-01-04T09:00:00" }),
  ).toThrow();
  await expect(
    call("appointment-create", { addressId: ADDRESS, startsAt: "2027-01-04T09:00:00Z" }),
  ).rejects.toMatchObject({
    reason: "time-invalid",
  });
  expect(
    (
      await call("appointment-conflict-list", {
        startsAt: "2027-01-04T10:00:00Z",
        endsAt: "2027-01-04T12:00:00Z",
        vehicleIds: [vehicleId],
      })
    ).conflicts,
  ).toEqual([{ kind: "vehicle", vehicleId, appointmentId: planned.id }]);
  expect((await call("appointment-update", { appointmentId: planned.id, addressId: ADDRESS })).id).toBe(planned.id);
  expect((await call("appointment-confirm", { appointmentId: planned.id })).state).toBe("confirmed");
  expect((await call("appointment-finish", { appointmentId: planned.id })).state).toBe("done");

  const { slots } = (await call("appointment-slot-suggest", {
    teamIds: [teamId],
    count: 2,
    from: "2027-01-05T00:00:00Z",
  })) as unknown as {
    slots: { startsAt: Date; endsAt: Date }[];
  };
  expect(slots.map(({ startsAt }) => startsAt.toISOString())).toEqual([
    "2027-01-05T09:00:00.000Z",
    "2027-01-05T11:00:00.000Z",
  ]);
  const json = slots.map(({ startsAt, endsAt }) => ({
    startsAt: startsAt.toISOString(),
    endsAt: endsAt.toISOString(),
  }));
  const tentative = await call("appointment-create", { addressId: ADDRESS, slots: json, teamIds: [teamId] });
  expect(tentative.state).toBe("tentative");
  const offered = await call("appointment-slot-offer", { appointmentId: tentative.id, slots: json });
  const slotId = (offered.slots as { id: string }[])[1]!.id;
  expect((await call("appointment-slot-choose", { appointmentId: tentative.id, slotId })).state).toBe("confirmed");
  expect((await call("appointment-read", { appointmentId: tentative.id })).startsAt).toEqual(
    new Date("2027-01-05T11:00:00Z"),
  );
  await expect(
    call("appointment-read", { appointmentId: "0190f0b8-0000-7000-8000-000000000009" }),
  ).rejects.toMatchObject({
    reason: "appointment-missing",
  });
  expect((await call("appointment-cancel", { appointmentId: tentative.id, reason: "Client away." })).state).toBe(
    "canceled",
  );
  const listed = await call("appointment-list", {
    from: "2027-01-01T00:00:00Z",
    to: "2027-02-01T00:00:00Z",
    states: ["canceled"],
  });
  expect((listed.items as { id: string }[]).map(({ id }) => id)).toEqual([tentative.id]);

  expect(await call("vehicle-delete", { vehicleId })).toEqual({ outcome: "retired" });
  expect(await call("absence-delete", { absenceId })).toBeNull();
  const { teamId: spare } = await call("team-create", { identifier: "spare" });
  expect(await call("team-delete", { teamId: spare })).toBeNull();
});
