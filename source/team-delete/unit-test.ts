import { afterAll, beforeAll, expect, test } from "vitest";
import { createAppointment } from "@sharadox/schedule-web-library/appointment-create";
import { createTeam } from "@sharadox/schedule-web-library/team-create";
import { deleteTeam } from "@sharadox/schedule-web-library/team-delete";
import { listTeams } from "@sharadox/schedule-web-library/team-list";
import { createVehicle } from "@sharadox/schedule-web-library/vehicle-create";
import { deleteVehicle } from "@sharadox/schedule-web-library/vehicle-delete";
import { listVehicles } from "@sharadox/schedule-web-library/vehicle-list";
import { TEST_SCHEDULE_CONFIGURATION } from "@sharadox/schedule-web-library/test-schedule-configuration";
import { createTestScheduleDatabase } from "@sharadox/schedule-web-library/test-schedule-database";
import type { TestScheduleDatabase } from "@sharadox/schedule-web-library/test-schedule-database/type";

let memory: TestScheduleDatabase;
const MISSING = "0190f0b8-0000-7000-8000-000000000009";
beforeAll(async () => {
  memory = await createTestScheduleDatabase();
});
afterAll(() => memory.close());

test("deletes an unused team, and refuses one an appointment books", async () => {
  const unused = await createTeam(memory.database, { identifier: "unused", memberIds: [await memory.createAccount()] });
  const used = await createTeam(memory.database, { identifier: "used" });
  await createAppointment(
    memory.database,
    {
      addressId: MISSING,
      startsAt: new Date("2027-01-04T09:00:00Z"),
      endsAt: new Date("2027-01-04T10:00:00Z"),
      teamIds: [used],
    },
    { configuration: TEST_SCHEDULE_CONFIGURATION },
  );
  await deleteTeam(memory.database, unused);
  await expect(deleteTeam(memory.database, used)).rejects.toMatchObject({ reason: "team-in-use" });
  await expect(deleteTeam(memory.database, MISSING)).rejects.toMatchObject({ reason: "team-missing" });
  await expect(deleteTeam(memory.database, "nope")).rejects.toThrow("uuid");
  expect((await listTeams(memory.database)).map(({ identifier }) => identifier)).toEqual(["used"]);
});

test("deletes a vehicle never booked, and retires one that was (listed only when asked)", async () => {
  const spare = await createVehicle(memory.database, { name: "Spare", plate: "SP-01" });
  const van = await createVehicle(memory.database, { name: "Van", plate: "VA-01" });
  await createAppointment(
    memory.database,
    {
      addressId: MISSING,
      startsAt: new Date("2027-01-05T09:00:00Z"),
      endsAt: new Date("2027-01-05T10:00:00Z"),
      vehicleIds: [van],
    },
    { configuration: TEST_SCHEDULE_CONFIGURATION },
  );
  expect(await deleteVehicle(memory.database, spare)).toEqual({ outcome: "deleted" });
  expect(await deleteVehicle(memory.database, van)).toEqual({ outcome: "retired" });
  expect(await deleteVehicle(memory.database, van)).toEqual({ outcome: "retired" });
  await expect(deleteVehicle(memory.database, MISSING)).rejects.toMatchObject({ reason: "vehicle-missing" });
  expect(await listVehicles(memory.database)).toEqual([]);
  expect(await listVehicles(memory.database, { includeRetired: true })).toEqual([
    { id: van, name: "Van", plate: "VA-01", retired: true },
  ]);
});
