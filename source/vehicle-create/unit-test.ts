import { afterAll, beforeAll, expect, test } from "vitest";
import { createVehicle } from "@sharadox/schedule-web-library/vehicle-create";
import { listVehicles } from "@sharadox/schedule-web-library/vehicle-list";
import { updateVehicle } from "@sharadox/schedule-web-library/vehicle-update";
import { createTestScheduleDatabase } from "@sharadox/schedule-web-library/test-schedule-database";
import type { TestScheduleDatabase } from "@sharadox/schedule-web-library/test-schedule-database/type";

let memory: TestScheduleDatabase;
beforeAll(async () => {
  memory = await createTestScheduleDatabase();
});
afterAll(() => memory.close());

test("adds vehicles, listed by name, and changes them", async () => {
  const van = await createVehicle(memory.database, { name: "Van", plate: "aa-00-bb" });
  const truck = await createVehicle(memory.database, { name: "Truck", plate: "CC-11-DD" });
  await updateVehicle(memory.database, { vehicleId: van, name: "Big Van", plate: "EE-22-FF" });
  expect(await listVehicles(memory.database)).toEqual([
    { id: van, name: "Big Van", plate: "EE-22-FF", retired: false },
    { id: truck, name: "Truck", plate: "CC-11-DD", retired: false },
  ]);
});

test("refuses a taken plate, a missing vehicle, and passes on what isn't a refusal", async () => {
  await createVehicle(memory.database, { name: "Car", plate: "GG-33-HH" });
  await expect(createVehicle(memory.database, { name: "Other", plate: "gg-33-hh" })).rejects.toMatchObject({
    reason: "plate-taken",
  });
  const other = await createVehicle(memory.database, { name: "Other", plate: "II-44-JJ" });
  await expect(
    updateVehicle(memory.database, { vehicleId: other, name: "Other", plate: "GG-33-HH" }),
  ).rejects.toMatchObject({
    reason: "plate-taken",
  });
  await expect(
    updateVehicle(memory.database, { vehicleId: "0190f0b8-0000-7000-8000-000000000009", name: "X", plate: "XX-00" }),
  ).rejects.toMatchObject({ reason: "vehicle-missing" });
  await expect(updateVehicle(memory.database, { vehicleId: "nope", name: "X", plate: "XX-00" })).rejects.toThrow(
    "uuid",
  );
  await expect(createVehicle(memory.database, { name: "Nul\u0000", plate: "KK-55" })).rejects.not.toMatchObject({
    reason: expect.any(String),
  });
});
