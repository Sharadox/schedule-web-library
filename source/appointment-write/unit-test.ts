import { sql } from "kysely";
import { afterAll, beforeAll, expect, test } from "vitest";
import { lockAppointment, settle } from "@sharadox/schedule-web-library/appointment-write";
import { createAppointment } from "@sharadox/schedule-web-library/appointment-create";
import { createVehicle } from "@sharadox/schedule-web-library/vehicle-create";
import { TEST_SCHEDULE_CONFIGURATION } from "@sharadox/schedule-web-library/test-schedule-configuration";
import { createTestScheduleDatabase } from "@sharadox/schedule-web-library/test-schedule-database";
import type { TestScheduleDatabase } from "@sharadox/schedule-web-library/test-schedule-database/type";

let memory: TestScheduleDatabase;
const ADDRESS = "0190f0b8-0000-7000-8000-00000000000a";
beforeAll(async () => {
  memory = await createTestScheduleDatabase();
});
afterAll(() => memory.close());

test("an overlap that raced past the checks is refused before the caller's commit", async () => {
  const van = await createVehicle(memory.database, { name: "Van", plate: "AA-00-BB" });
  const span = { startsAt: new Date("2027-01-04T09:00:00Z"), endsAt: new Date("2027-01-04T11:00:00Z") };
  await createAppointment(
    memory.database,
    { addressId: ADDRESS, ...span, vehicleIds: [van] },
    { configuration: TEST_SCHEDULE_CONFIGURATION },
  );
  await expect(
    memory.database.transaction().execute((transaction) =>
      settle(transaction, async () => {
        const { id } = await transaction
          .insertInto("appointment")
          .values({ starts_at: span.startsAt, ends_at: span.endsAt, address_id: ADDRESS })
          .returning("id")
          .executeTakeFirstOrThrow();
        await transaction.insertInto("appointment_vehicle").values({ appointment_id: id, vehicle_id: van }).execute();
      }),
    ),
  ).rejects.toMatchObject({ reason: "appointment-conflict" });
});

test("passes on anything else, and reads a closed appointment when allowed", async () => {
  await expect(
    memory.database
      .transaction()
      .execute((transaction) => settle(transaction, () => sql`select 1/0`.execute(transaction))),
  ).rejects.toThrow("division by zero");
  const { id } = await createAppointment(
    memory.database,
    { addressId: ADDRESS, startsAt: new Date("2027-01-05T09:00:00Z"), endsAt: new Date("2027-01-05T10:00:00Z") },
    { configuration: TEST_SCHEDULE_CONFIGURATION },
  );
  await memory.database.insertInto("appointment_canceled").values({ appointment_id: id, reason_text: "No." }).execute();
  const read = await memory.database
    .transaction()
    .execute((transaction) => lockAppointment(transaction, id, { closed: true }));
  expect(read.state).toBe("canceled");
});
