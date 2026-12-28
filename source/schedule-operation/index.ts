import { z } from "zod";
import { createAbsence } from "@sharadox/schedule-web-library/absence-create";
import { deleteAbsence } from "@sharadox/schedule-web-library/absence-delete";
import { listAbsences } from "@sharadox/schedule-web-library/absence-list";
import { updateAbsence } from "@sharadox/schedule-web-library/absence-update";
import { cancelAppointment } from "@sharadox/schedule-web-library/appointment-cancel";
import { confirmAppointment } from "@sharadox/schedule-web-library/appointment-confirm";
import { createAppointment } from "@sharadox/schedule-web-library/appointment-create";
import { finishAppointment } from "@sharadox/schedule-web-library/appointment-finish";
import { listAppointments } from "@sharadox/schedule-web-library/appointment-list";
import { readAppointment } from "@sharadox/schedule-web-library/appointment-read";
import { chooseAppointmentSlot } from "@sharadox/schedule-web-library/appointment-slot-choose";
import { offerAppointmentSlots } from "@sharadox/schedule-web-library/appointment-slot-offer";
import { updateAppointment } from "@sharadox/schedule-web-library/appointment-update";
import { findConflicts } from "@sharadox/schedule-web-library/conflict-find";
import {
  APPOINTMENT_SLOT_MAXIMUM,
  APPOINTMENT_STATES,
  CANCEL_REASON_MAXIMUM_LENGTH,
  VEHICLE_NAME_MAXIMUM_LENGTH,
} from "@sharadox/schedule-web-library/schedule";
import { ScheduleRefusal } from "@sharadox/schedule-web-library/schedule-refusal";
import { suggestSlots } from "@sharadox/schedule-web-library/slot-suggest";
import { createTeam } from "@sharadox/schedule-web-library/team-create";
import { deleteTeam } from "@sharadox/schedule-web-library/team-delete";
import { listTeams } from "@sharadox/schedule-web-library/team-list";
import { updateTeam } from "@sharadox/schedule-web-library/team-update";
import { createVehicle } from "@sharadox/schedule-web-library/vehicle-create";
import { deleteVehicle } from "@sharadox/schedule-web-library/vehicle-delete";
import { listVehicles } from "@sharadox/schedule-web-library/vehicle-list";
import { updateVehicle } from "@sharadox/schedule-web-library/vehicle-update";
import type { AppointmentInput } from "@sharadox/schedule-web-library/appointment-create/type";
import type { ScheduleOperation } from "@sharadox/schedule-web-library/schedule-operation/type";
import type { ScheduleOptions } from "@sharadox/schedule-web-library/schedule/type";

const id = z.uuid();
const ids = z.array(id).max(100);
/** An instant as ISO text with its offset (`2027-03-29T09:00:00+01:00`), read as a `Date`. */
const instant = z.iso.datetime({ offset: true }).transform((value) => new Date(value));
const day = z.iso.date();
const span = z.object({ startsAt: instant, endsAt: instant });
const resources = { teamIds: ids.optional(), accountIds: ids.optional(), vehicleIds: ids.optional() };
const state = z.enum(APPOINTMENT_STATES);

const appointment = z.object({
  id,
  state,
  startsAt: z.date(),
  endsAt: z.date(),
  addressId: id,
  teamIds: z.array(id),
  accountIds: z.array(id),
  vehicleIds: z.array(id),
  slots: z.array(z.object({ id, startsAt: z.date(), endsAt: z.date(), chosen: z.boolean() })),
  canceledReason: z.string().nullable(),
  createdAt: z.date(),
  confirmedAt: z.date().nullable(),
  doneAt: z.date().nullable(),
  canceledAt: z.date().nullable(),
  sequence: z.number().int(),
});
const conflict = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("team"), teamId: id, appointmentId: id }),
  z.object({ kind: z.literal("person"), accountId: id, appointmentId: id }),
  z.object({ kind: z.literal("vehicle"), vehicleId: id, appointmentId: id }),
  z.object({ kind: z.literal("absence"), accountId: id, absenceId: id }),
  z.object({ kind: z.literal("vehicle-retired"), vehicleId: id }),
  z.object({ kind: z.literal("working-hours") }),
]);
const team = z.object({ id, identifier: z.string(), memberIds: z.array(id) });
const vehicle = z.object({ id, name: z.string(), plate: z.string(), retired: z.boolean() });
const vehicleInput = { name: z.string().max(VEHICLE_NAME_MAXIMUM_LENGTH * 2), plate: z.string().max(40) };
const absence = z.object({ id, accountId: id, startsOn: day, endsOn: day });

/** Declares one operation, keeping its input and output types. */
const operation = <Input extends z.ZodType, Output extends z.ZodType>(declared: ScheduleOperation<Input, Output>) =>
  declared;

/**
 * The schedule operations, each declared once for an application's operation registry (its API routes, server
 * actions, OpenAPI and `llms.txt`): `appointment-*` (list, read, create, update, slot-suggest, slot-offer, slot-choose,
 * confirm, cancel, finish, conflict-list), `team-*`, `vehicle-*` and `absence-*` (list, create, update, delete). Each
 * names the way of the Action it needs; the application decides which Action (`appointment`, `team`, `vehicle`,
 * `absence`; a client choosing a slot of their own visit: `own-work`), checks it, parses the input with `input`, and
 * answers a `ScheduleRefusal` as a refusal (`{ "refused": reason, "conflicts": [...] }`). `options` are the company's
 * rules, the clock and the events (see `ScheduleOptions`).
 *
 * @example
 * const operations = createScheduleOperations({ configuration, onEvent });
 * const offer = operations["appointment-slot-offer"];
 * const answer = await offer.run(database, offer.input.parse(body));
 */
export function createScheduleOperations(options: ScheduleOptions) {
  return {
    "appointment-list": operation({
      name: "appointment-list",
      way: "read",
      description:
        "Lists the appointments (collections, deliveries, installations) overlapping a time of up to 62 days, by start, optionally of some teams, people (named or in a booked team), vehicles or states.",
      input: z.object({ from: instant, to: instant, ...resources, states: z.array(state).max(5).optional() }),
      output: z.object({ items: z.array(appointment) }),
      run: async (database, input) => ({ items: await listAppointments(database, input) }),
    }),
    "appointment-read": operation({
      name: "appointment-read",
      way: "read",
      description: "Reads one appointment with its state, time, address, teams, people, vehicles and offered slots.",
      input: z.object({ appointmentId: id }),
      output: appointment,
      run: async (database, { appointmentId }) => {
        const found = await readAppointment(database, appointmentId);
        if (!found) throw new ScheduleRefusal("appointment-missing");
        return found;
      },
    }),
    "appointment-create": operation({
      name: "appointment-create",
      way: "create",
      description:
        "Creates an appointment at an address booking teams, people and vehicles: with its time (planned, to be confirmed) or with slots for the client to choose from (tentative). Refused when the time conflicts with another booking, an absence, a retired vehicle or working hours (unless outsideWorkingHours).",
      input: z.object({
        addressId: id,
        startsAt: instant.optional(),
        endsAt: instant.optional(),
        slots: z.array(span).max(APPOINTMENT_SLOT_MAXIMUM).optional(),
        outsideWorkingHours: z.boolean().optional(),
        ...resources,
      }),
      output: appointment,
      run: (database, { slots, startsAt, endsAt, ...input }) => {
        if (slots) return createAppointment(database, { ...input, slots }, options);
        if (!startsAt || !endsAt) throw new ScheduleRefusal("time-invalid");
        return createAppointment(database, { ...input, startsAt, endsAt } satisfies AppointmentInput, options);
      },
    }),
    "appointment-update": operation({
      name: "appointment-update",
      way: "write",
      description:
        "Changes an appointment's time (Set Time: ends a wait for the client's choice, and a moved confirmed visit needs confirming again), address, or what it books (each list as a whole).",
      input: z.object({
        appointmentId: id,
        startsAt: instant.optional(),
        endsAt: instant.optional(),
        addressId: id.optional(),
        outsideWorkingHours: z.boolean().optional(),
        ...resources,
      }),
      output: appointment,
      run: (database, input) => updateAppointment(database, input, options),
    }),
    "appointment-slot-suggest": operation({
      name: "appointment-slot-suggest",
      way: "read",
      description:
        "Suggests the next free slots for some teams, people and vehicles within working hours, skipping booked times and absences: what to offer a client.",
      input: z.object({
        ...resources,
        durationMinutes: z
          .number()
          .int()
          .min(1)
          .max(7 * 24 * 60)
          .optional(),
        count: z.number().int().min(1).max(APPOINTMENT_SLOT_MAXIMUM).optional(),
        from: instant.optional(),
        days: z.number().int().min(1).max(366).optional(),
        exceptAppointmentId: id.optional(),
      }),
      output: z.object({ slots: z.array(z.object({ startsAt: z.date(), endsAt: z.date() })) }),
      run: async (database, input) => ({ slots: await suggestSlots(database, input, options) }),
    }),
    "appointment-slot-offer": operation({
      name: "appointment-slot-offer",
      way: "write",
      description:
        "Offers slots for an appointment for the client to choose one (it becomes tentative and books nothing until then); replaces earlier slots, a choice and a confirmation.",
      input: z.object({
        appointmentId: id,
        slots: z.array(span).min(1).max(APPOINTMENT_SLOT_MAXIMUM),
        outsideWorkingHours: z.boolean().optional(),
      }),
      output: appointment,
      run: (database, input) => offerAppointmentSlots(database, input, options),
    }),
    "appointment-slot-choose": operation({
      name: "appointment-slot-choose",
      way: "write",
      description:
        "Chooses one of an appointment's offered slots (the client's choice): the appointment takes its time and is confirmed.",
      input: z.object({ appointmentId: id, slotId: id }),
      output: appointment,
      run: (database, input) => chooseAppointmentSlot(database, input, options),
    }),
    "appointment-confirm": operation({
      name: "appointment-confirm",
      way: "write",
      description: "Confirms a planned appointment's time (agreed with the client).",
      input: z.object({ appointmentId: id }),
      output: appointment,
      run: (database, { appointmentId }) => confirmAppointment(database, appointmentId, options),
    }),
    "appointment-cancel": operation({
      name: "appointment-cancel",
      way: "write",
      description: "Cancels an appointment with the reason; it books nothing any more.",
      input: z.object({ appointmentId: id, reason: z.string().max(CANCEL_REASON_MAXIMUM_LENGTH * 2) }),
      output: appointment,
      run: (database, input) => cancelAppointment(database, input, options),
    }),
    "appointment-finish": operation({
      name: "appointment-finish",
      way: "write",
      description: "Marks a confirmed appointment done: the visit happened.",
      input: z.object({ appointmentId: id }),
      output: appointment,
      run: (database, { appointmentId }) => finishAppointment(database, appointmentId, options),
    }),
    "appointment-conflict-list": operation({
      name: "appointment-conflict-list",
      way: "read",
      description:
        "Lists what stands in the way of a time for some teams, people and vehicles: overlapping bookings, absences, retired vehicles and, unless workingHours is false, working hours.",
      input: z.object({
        startsAt: instant,
        endsAt: instant,
        ...resources,
        exceptAppointmentId: id.optional(),
        workingHours: z.boolean().optional(),
      }),
      output: z.object({ conflicts: z.array(conflict) }),
      run: async (database, input) => ({ conflicts: await findConflicts(database, input, options.configuration) }),
    }),
    "team-list": operation({
      name: "team-list",
      way: "read",
      description: "Lists the teams (fitters, drivers…) by identifier, with their members' Accounts.",
      input: z.object({}),
      output: z.object({ items: z.array(team) }),
      run: async (database) => ({ items: await listTeams(database) }),
    }),
    "team-create": operation({
      name: "team-create",
      way: "create",
      description:
        "Creates a team with a kebab-case identifier (its words come from the configuration) and its members.",
      input: z.object({ identifier: z.string().max(64), memberIds: ids.optional() }),
      output: z.object({ teamId: id }),
      run: async (database, input) => ({ teamId: await createTeam(database, input) }),
    }),
    "team-update": operation({
      name: "team-update",
      way: "write",
      description: "Renames a team or sets its members (as a whole).",
      input: z.object({ teamId: id, identifier: z.string().max(64).optional(), memberIds: ids.optional() }),
      output: z.null(),
      run: async (database, input) => {
        await updateTeam(database, input);
        return null;
      },
    }),
    "team-delete": operation({
      name: "team-delete",
      way: "delete",
      description: "Deletes a team; refused while an appointment books it.",
      input: z.object({ teamId: id }),
      output: z.null(),
      run: async (database, { teamId }) => {
        await deleteTeam(database, teamId);
        return null;
      },
    }),
    "vehicle-list": operation({
      name: "vehicle-list",
      way: "read",
      description: "Lists the fleet by name, with the retired vehicles when asked.",
      input: z.object({ includeRetired: z.boolean().optional() }),
      output: z.object({ items: z.array(vehicle) }),
      run: async (database, input) => ({ items: await listVehicles(database, input) }),
    }),
    "vehicle-create": operation({
      name: "vehicle-create",
      way: "create",
      description: "Adds a vehicle with its name and plate.",
      input: z.object(vehicleInput),
      output: z.object({ vehicleId: id }),
      run: async (database, input) => ({ vehicleId: await createVehicle(database, input) }),
    }),
    "vehicle-update": operation({
      name: "vehicle-update",
      way: "write",
      description: "Changes a vehicle's name and plate.",
      input: z.object({ vehicleId: id, ...vehicleInput }),
      output: z.null(),
      run: async (database, input) => {
        await updateVehicle(database, input);
        return null;
      },
    }),
    "vehicle-delete": operation({
      name: "vehicle-delete",
      way: "delete",
      description:
        "Takes a vehicle out of the fleet: deleted when never booked, otherwise retired and kept for its history.",
      input: z.object({ vehicleId: id }),
      output: z.object({ outcome: z.enum(["deleted", "retired"]) }),
      run: (database, { vehicleId }) => deleteVehicle(database, vehicleId),
    }),
    "absence-list": operation({
      name: "absence-list",
      way: "read",
      description: "Lists holidays and leave by first day, of some people and touching some days when given.",
      input: z.object({ accountIds: ids.optional(), from: day.optional(), to: day.optional() }),
      output: z.object({ items: z.array(absence) }),
      run: async (database, input) => ({ items: await listAbsences(database, input) }),
    }),
    "absence-create": operation({
      name: "absence-create",
      way: "create",
      description:
        "Records a person's holidays or leave, whole days (first and last included, in the company's time zone).",
      input: z.object({ accountId: id, startsOn: day, endsOn: day }),
      output: z.object({ absenceId: id }),
      run: async (database, input) => ({ absenceId: await createAbsence(database, input) }),
    }),
    "absence-update": operation({
      name: "absence-update",
      way: "write",
      description: "Moves an absence's days.",
      input: z.object({ absenceId: id, startsOn: day, endsOn: day }),
      output: z.null(),
      run: async (database, input) => {
        await updateAbsence(database, input);
        return null;
      },
    }),
    "absence-delete": operation({
      name: "absence-delete",
      way: "delete",
      description: "Deletes an absence.",
      input: z.object({ absenceId: id }),
      output: z.null(),
      run: async (database, { absenceId }) => {
        await deleteAbsence(database, absenceId);
        return null;
      },
    }),
  };
}
