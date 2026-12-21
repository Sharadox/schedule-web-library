import { VEHICLE_NAME_MAXIMUM_LENGTH } from "@sharadox/schedule-web-library/schedule";
import { ScheduleRefusal } from "@sharadox/schedule-web-library/schedule-refusal";

/**
 * A vehicle's name and plate as stored: the name trimmed (1–100), the plate in capitals with single spaces or hyphens
 * (2–20 letters and digits). Refuses `vehicle-invalid`.
 *
 * @example
 * normalizeVehicle({ name: " Van ", plate: "aa-00 bb" }); // { name: "Van", plate: "AA-00 BB" }
 */
export function normalizeVehicle({ name, plate }: { name: string; plate: string }): { name: string; plate: string } {
  const trimmedName = name.trim();
  const cleanPlate = plate.trim().toUpperCase().replace(/\s+/g, " ");
  if (
    trimmedName.length === 0 ||
    trimmedName.length > VEHICLE_NAME_MAXIMUM_LENGTH ||
    !/^[A-Z0-9][A-Z0-9 -]{0,18}[A-Z0-9]$/.test(cleanPlate)
  ) {
    throw new ScheduleRefusal("vehicle-invalid");
  }
  return { name: trimmedName, plate: cleanPlate };
}
