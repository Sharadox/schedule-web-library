import { expect, test } from "vitest";
import { normalizeVehicle } from "@sharadox/schedule-web-library/vehicle-normalize";

test("trims the name and writes the plate in capitals", () => {
  expect(normalizeVehicle({ name: "  Big Van ", plate: " aa-00   bb " })).toEqual({
    name: "Big Van",
    plate: "AA-00 BB",
  });
});

test("refuses an empty or long name and a plate that isn't one", () => {
  for (const vehicle of [
    { name: " ", plate: "AA-00-BB" },
    { name: "a".repeat(101), plate: "AA-00-BB" },
    { name: "Van", plate: "A" },
    { name: "Van", plate: "AA_00" },
    { name: "Van", plate: "-AA" },
  ]) {
    expect(() => normalizeVehicle(vehicle)).toThrow("vehicle-invalid");
  }
});
