"use client";
import { StatusBadge } from "@sharadox/interface-web-library/status-badge";
import { TextField } from "@sharadox/interface-web-library/text-field";
import { ResourceList } from "@sharadox/schedule-web-library/resource-list";
import { VEHICLE_NAME_MAXIMUM_LENGTH } from "@sharadox/schedule-web-library/schedule";
import { SCHEDULE_WORDS, say } from "@sharadox/schedule-web-library/schedule-words";
import type { VehicleSectionProperties } from "@sharadox/schedule-web-library/vehicle-section/type";
import type { Vehicle } from "@sharadox/schedule-web-library/schedule/type";

/** The vehicle a form describes. */
const readVehicle = (form: FormData, vehicle: Vehicle | undefined): Vehicle => ({
  id: vehicle?.id ?? "",
  name: String(form.get("name")).trim(),
  plate: String(form.get("plate")).trim().toUpperCase(),
  retired: false,
});

/**
 * The Vehicles section: each vehicle's name and plate, Add Vehicle first, then Edit and Delete (a vehicle that had
 * visits is retired instead, and shown so, without Edit). A plate another vehicle has shows on Plate.
 *
 * @example
 * <VehicleSection locale="en" vehicles={vehicles} onCreate={create} onUpdate={update} onDelete={remove} />
 */
export function VehicleSection({
  locale,
  vehicles,
  onCreate,
  onUpdate,
  onDelete,
  hideTitle,
}: VehicleSectionProperties) {
  return (
    <ResourceList<Vehicle>
      locale={locale}
      title={hideTitle ? undefined : say(SCHEDULE_WORDS.vehicle.vehicles, locale)}
      description={hideTitle ? undefined : say(SCHEDULE_WORDS.vehicle.vehiclesText, locale)}
      addLabel={say(SCHEDULE_WORDS.vehicle.add, locale)}
      emptyTitle={say(SCHEDULE_WORDS.vehicle.noVehicles, locale)}
      emptyText={say(SCHEDULE_WORDS.vehicle.noVehiclesText, locale)}
      items={vehicles}
      identify={(vehicle) => vehicle.id || vehicle.plate}
      describe={(vehicle) => (
        <>
          <strong>{vehicle.name}</strong>
          <small>{vehicle.plate}</small>
          {vehicle.retired && <StatusBadge>{say(SCHEDULE_WORDS.vehicle.retired, locale)}</StatusBadge>}
        </>
      )}
      editable={(vehicle) => !vehicle.retired}
      refusalField={(reason) => (reason === "plate-taken" ? "plate" : null)}
      fields={(vehicle, errorOn) => (
        <>
          <TextField
            label={say(SCHEDULE_WORDS.vehicle.name, locale)}
            name="name"
            defaultValue={vehicle?.name}
            error={errorOn("name")}
            required
            maxLength={VEHICLE_NAME_MAXIMUM_LENGTH}
          />
          <TextField
            label={say(SCHEDULE_WORDS.vehicle.plate, locale)}
            name="plate"
            defaultValue={vehicle?.plate}
            error={errorOn("plate")}
            required
            maxLength={20}
          />
        </>
      )}
      readItem={readVehicle}
      onSave={(form, vehicle) => {
        const { name, plate } = readVehicle(form, vehicle);
        return vehicle ? onUpdate({ vehicleId: vehicle.id, name, plate }) : onCreate({ name, plate });
      }}
      onDelete={(vehicle) => onDelete(vehicle.id)}
    />
  );
}
