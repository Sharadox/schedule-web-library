# @sharadox/schedule-web-library

Scheduling for web applications: appointments (collections, deliveries, installations: visits) at a time and an
address, booking teams, people and vehicles; conflicts between them, absences and working hours; time slots offered to
the client, who chooses one; the calendar screens; and calendar files (`.ics`, RFC 5545) for confirmations.

- **Generic:** nothing names a company. The company's rules are a `ScheduleConfiguration` (time zone, workdays,
  working hours, slot length, slots offered), read on its wall clock, the nights the clocks change included.
- **The Database rules:** Postgres tables built with `@sharadox/database-web-library`'s helpers: UUIDv7 ids, the audit
  columns on every table, presence tables for an appointment's facts (`appointment_tentative`, `appointment_confirmed`,
  `appointment_done`, `appointment_canceled`), triggers refusing impossible states and overlapping bookings.
- **No other domain library:** an appointment's address is party-web-library's `address` row, named by id only
  (`SCHEDULE_OUTSIDE_REFERENCES`); the application composing both adds the foreign key. Reminders and emails are the
  application's: every change calls the injected `onEvent` in its own transaction (`appointmentReminderTime` says when
  the reminder is due), so this library depends on neither reminder-web-library nor email-web-library.
- **Agent-first:** every action is a declared operation (`createScheduleOperations`) with zod schemas.
- **Screens:** the calendar, an appointment's card with its actions, Set Time, Offer Slots, the client's slot picker,
  and the Teams, Vehicles and Absences sections, in English and Portuguese, made of `@sharadox/interface-web-library`'s
  pieces.

## Install

```sh
pnpm add @sharadox/schedule-web-library
pnpm add -D @electric-sql/pglite   # for createTestScheduleDatabase in tests
```

The screens need React 19 (client components); everything else runs on the server with Kysely.

## Configuration

Where the tables go and what they reference is given to `migrateSchedule`:

| Option         | Default                       | Meaning                                                                    |
| -------------- | ----------------------------- | -------------------------------------------------------------------------- |
| `schema`       | `platform`                    | The schema of the tables (made when missing)                               |
| `accountTable` | `account.account`             | The accounts' table: team members, people booked and absences reference it |
| `actorTable`   | `account.application_account` | Whoever acts, which the audit columns `created_by`… reference              |

Give the same options every time: the migrations are checksummed and recorded in `<schema>.schedule_migration`. Who
acts is the transaction setting `<schema>.actor` (account-web-library's `asActor` sets it); unset means a system job.
The functions run with the schema first in the connection's search path (`createDatabase({ schema: "platform" })`).

The appointment functions take `ScheduleOptions`:

```ts
const options: ScheduleOptions = {
  configuration: {
    timeZone: "Europe/Lisbon",
    workdays: ["monday", "tuesday", "wednesday", "thursday", "friday"],
    hours: ["09:00", "18:00"],
    slotMinutes: 120,
    slotsOffered: 3,
  },
  now: () => new Date(), // the clock (inject one in tests)
  onEvent: async ({ name, appointment }, transaction) => {
    // "appointment-confirmed": email the confirmation with writeCalendarFile, plan the reminder…
  },
};
```

## Example

```ts
import { migrateSchedule } from "@sharadox/schedule-web-library/schedule-migrate";
import { createAppointment } from "@sharadox/schedule-web-library/appointment-create";
import { suggestSlots } from "@sharadox/schedule-web-library/slot-suggest";
import { offerAppointmentSlots } from "@sharadox/schedule-web-library/appointment-slot-offer";
import { chooseAppointmentSlot } from "@sharadox/schedule-web-library/appointment-slot-choose";

await migrateSchedule(database); // a deploy step

// Logistics offers three free times for the fitters and the van; the client picks one.
const resources = { teamIds: [fitters], vehicleIds: [van] };
const slots = await suggestSlots(database, resources, options);
const visit = await createAppointment(database, { addressId, slots, ...resources }, options); // tentative
await chooseAppointmentSlot(database, { appointmentId: visit.id, slotId: visit.slots[1]!.id }, options); // confirmed
```

## States

`tentative` (slots offered, nothing booked) → `confirmed` (the client chose a slot); or `planned` (a time set by
staff) → `confirmed` (`confirmAppointment`); then `done` (`finishAppointment`), or `canceled` at any point before.
Moving a confirmed appointment takes its confirmation back (`planned` again); setting the time of a tentative one ends
the wait. Only booked appointments (neither tentative nor canceled) can conflict.

## Tables

All in the schema given, each with `id` (UUIDv7) and `created_at`, `created_by`, `last_updated_at`, `last_updated_by`.

| Table                     | Columns                                                        | Rule                                                                     |
| ------------------------- | -------------------------------------------------------------- | ------------------------------------------------------------------------ |
| `team`                    | `identifier` (kebab-case, unique on `lower`)                   | Its words come from the application                                      |
| `team_member`             | `team_id`, `account_id` → `accountTable` (unique pair)         |                                                                          |
| `vehicle`                 | `name` (1–100), `plate` (capitals, unique)                     |                                                                          |
| `vehicle_retired`         | `vehicle_id` (unique)                                          | Kept for its history, booked no more                                     |
| `appointment`             | `starts_at`, `ends_at` (after it, within a week), `address_id` | `address_id` keyed by the application (`RESTRICT`)                       |
| `appointment_team`        | `appointment_id`, `team_id` **RESTRICT**                       | No two booked appointments overlap on a team (checked at commit)         |
| `appointment_person`      | `appointment_id`, `account_id`                                 | Nor on a person, named or a member of a booked team                      |
| `appointment_vehicle`     | `appointment_id`, `vehicle_id` **RESTRICT**                    | Nor on a vehicle                                                         |
| `appointment_tentative`   | `appointment_id` (unique)                                      | Has slots; never with `appointment_confirmed`                            |
| `appointment_slot`        | `appointment_id`, `starts_at`, `ends_at`                       | Offered only while tentative; one per start                              |
| `appointment_slot_chosen` | `appointment_slot_id` (unique), `appointment_id` (unique)      | Copies the slot's time onto the appointment and ends the tentative state |
| `appointment_confirmed`   | `appointment_id` (unique)                                      |                                                                          |
| `appointment_canceled`    | `appointment_id` (unique), `reason_text` (1–2,000)             | Never with `appointment_done`                                            |
| `appointment_done`        | `appointment_id` (unique)                                      | Only once confirmed                                                      |
| `absence`                 | `account_id`, `starts_on`, `ends_on` (days, inclusive)         | A conflict on those days (the company's time zone)                       |

## API

Each export has its own entry point (`@sharadox/schedule-web-library/<name>`). Functions take a
`Kysely<ScheduleDatabase>` and throw `ScheduleRefusal` (with a `reason`, and for `appointment-conflict` the
`conflicts`) when they refuse; anything else thrown is a crash. Each runs in the caller's transaction when given one.

### Database

- **`schedule-migration`** `createScheduleMigrations(options?)` → `Migration[]`; `SCHEDULE_MIGRATION_TABLE`
  (`schedule_migration`); `SCHEDULE_TABLES`; `SCHEDULE_OUTSIDE_REFERENCES`. Type `ScheduleMigrationOptions`.
- **`schedule-migrate`** `migrateSchedule(database, options?)` → names applied (schema made when missing, behind a lock).
- **`schedule-database`** (types) `ScheduleDatabase` and each table's row type.
- **`test-schedule-database`** `createTestScheduleDatabase()` → `{ database, close, createAccount, createActor,
deleteAccount }`: PGlite in memory with the tables in `platform` and stand-ins for the account tables.
- **`test-schedule-configuration`** `TEST_SCHEDULE_CONFIGURATION`: Lisbon, Monday to Friday 09:00–18:00, three
  2-hour slots.

### Appointments

- **`appointment-create`** `createAppointment(database, input, options)` → `Appointment`: with `startsAt`/`endsAt`
  (planned) or `slots` (tentative). Refusals: `time-invalid`, `slots-invalid`, `time-past`, `appointment-conflict`,
  `team-missing`, `vehicle-missing`, `account-missing`. `outsideWorkingHours: true` books outside working hours.
- **`appointment-update`** `updateAppointment(database, update, options)`: time, address, teams, people, vehicles.
  Refusals: `appointment-missing`, `appointment-closed`, and create's.
- **`appointment-slot-offer`** `offerAppointmentSlots(database, { appointmentId, slots, outsideWorkingHours? }, options)`;
  `writeSlots` (in a transaction). Refusals: `slots-invalid`, `time-past`, `appointment-conflict`, `appointment-closed`.
- **`appointment-slot-choose`** `chooseAppointmentSlot(database, { appointmentId, slotId }, options)`. Refusals:
  `appointment-not-tentative`, `slot-missing`, `time-past`, `appointment-conflict`, `appointment-closed`.
- **`appointment-confirm`** `confirmAppointment(database, id, options)` (`appointment-tentative`,
  `appointment-confirmed`); **`appointment-finish`** `finishAppointment(database, id, options)`
  (`appointment-not-confirmed`); **`appointment-cancel`** `cancelAppointment(database, { appointmentId, reason },
options)` (`reason-invalid`); each also `appointment-missing`, `appointment-closed`.
- **`appointment-read`** `readAppointment(database, id)` → `Appointment | null`; **`appointment-list`**
  `listAppointments(database, { from, to, teamIds?, accountIds?, vehicleIds?, states? })` (at most 62 days);
  **`appointment-select`** `selectAppointments(database, filter)`.
- **`conflict-find`** `findConflicts(database, { startsAt, endsAt, teamIds?, accountIds?, vehicleIds?,
exceptAppointmentId?, workingHours? }, configuration)` → `Conflict[]` (`team`, `person`, `vehicle`, `absence`,
  `vehicle-retired`, `working-hours`).
- **`slot-suggest`** `suggestSlots(database, { teamIds?, accountIds?, vehicleIds?, durationMinutes?, count?, from?,
days?, exceptAppointmentId? }, options)` → free `TimeSpan[]`, stepping the wall clock by `slotMinutes`.
- **`working-hours`** `isWithinWorkingHours(span, configuration)`, `workingDay(date, configuration)`.
- **`appointment-reminder-time`** `appointmentReminderTime(appointment, hoursBefore, now)` → `Date | null`.
- **`appointment-write`** `checkSpan`, `writeResources`, `refuseConflicts`, `settle`, `lockAppointment`, `announce`:
  what the functions above share.

### Teams, vehicles, absences

- **`team-create`** `createTeam(database, { identifier, memberIds? })`; **`team-update`** `updateTeam(database, {
teamId, identifier?, memberIds? })`; **`team-delete`** `deleteTeam(database, teamId)` (`team-in-use`);
  **`team-list`** `listTeams(database)`; **`team-write`** `checkTeamIdentifier`, `writeTeamMembers`.
- **`vehicle-create`**, **`vehicle-update`** (`plate-taken`, `vehicle-invalid`), **`vehicle-delete`**
  `deleteVehicle(database, id)` → `{ outcome: "deleted" | "retired" }`, **`vehicle-list`** `listVehicles(database, {
includeRetired? })`, **`vehicle-normalize`** `normalizeVehicle`.
- **`absence-create`**, **`absence-update`**, **`absence-delete`**, **`absence-list`** `listAbsences(database, {
accountIds?, from?, to? })`, **`absence-check`** `checkAbsenceDays`.

### Calendar files

- **`calendar-file-write`** `writeCalendarFile({ events, method?, productIdentifier, now })` → RFC 5545 text (CRLF,
  folded at 75 octets, UTC times). Types `CalendarFile`, `CalendarFileEvent`.
- **`appointment-calendar-event`** `appointmentCalendarEvent(appointment, { domain, summary, description?, location?,
url?, organizer? })` → its event (`UID` `<id>@<domain>`, `SEQUENCE` the appointment's, `STATUS` by state).

### Values

- **`schedule`** `APPOINTMENT_STATES`, `WEEKDAYS`, `APPOINTMENT_SLOT_MAXIMUM` (10), `CANCEL_REASON_MAXIMUM_LENGTH`,
  `VEHICLE_NAME_MAXIMUM_LENGTH`; types `Appointment`, `AppointmentSlot`, `AppointmentState`, `Team`, `Vehicle`,
  `Absence`, `TimeSpan`, `ScheduleConfiguration`, `ScheduleOptions`, `ScheduleEvent`, `ScheduleResources`, `Conflict`.
- **`schedule-refusal`** `ScheduleRefusal`, `isScheduleRefusal`; type `ScheduleRefusalReason`.

Database errors are read with database-web-library's `database-error-code`.

### Operations (agent-first)

**`schedule-operation`** `createScheduleOperations(options)` → `appointment-list`, `appointment-read`,
`appointment-create`, `appointment-update`, `appointment-slot-suggest`, `appointment-slot-offer`,
`appointment-slot-choose`, `appointment-confirm`, `appointment-cancel`, `appointment-finish`,
`appointment-conflict-list`, `team-*`, `vehicle-*`, `absence-*` (`list`, `create`, `update`, `delete`), each `{ name,
way, description, input, output, run(database, input) }` (zod; instants as ISO text with their offset). The
application's registry serves each at `/api/<object>/<verb>`, checks the Action it chooses in the operation's `way`,
and answers a `ScheduleRefusal` as `{ "refused": reason, "conflicts": [...] }`.

### Screens

Client components; every word in English and Portuguese (`locale`); server actions answer `ScreenAnswer` (null, or
`{ reason }`). Each shows at once and streams its data inside its own `Suspense`; times are on the company's wall
clock (`timeZone`).

- **`appointment-calendar`** `AppointmentCalendar({ locale, timeZone, appointments, titleOf, hrefOf?, onSelect?, teams?,
people?, vehicles?, showCanceled?, view…, date… })`: the interface's Calendar with a filter by team, person or vehicle.
- **`appointment-card`** `AppointmentCard({ locale, timeZone, appointment, title, address?, names?, durationMinutes,
slotsOffered, suggestSlots?, onConfirm?, onFinish?, onCancel?, onOfferSlots?, onSetTime? })`.
- **`appointment-time-form`** `AppointmentTimeForm` (Set Time); **`slot-offer-form`** `SlotOfferForm` (Offer Slots);
  **`duration-select`** `DurationSelect`.
- **`slot-picker`** `SlotPicker({ locale, timeZone, appointment, title, onChoose })`: the client's page; a time too
  long for a narrow screen wraps onto two lines (it fits 320 px).
- **`team-section`** `TeamSection`, **`vehicle-section`** `VehicleSection`, **`absence-section`** `AbsenceSection`,
  built on **`resource-list`** `ResourceList` (Add first, in a row of its own before the list, unless `addable` is
  false; Edit in place, Delete, optimistic; the form stays open while the server answers, Save showing its loader,
  and closes once done; refused, it stays as typed, the refusal in a notification and on the field it is about:
  `refusalField(reason)` names it, and `fields(item, errorOn)` passes `errorOn(name)` as that field's `error`; a
  plate another vehicle has shows on Plate, an identifier another team has on Identifier). `TeamSection`'s `onCreate`, `onUpdate` and `onDelete` are each
  optional: Add Team, Edit and Delete show only when given. Each takes `hideTitle`, for a page whose section heading
  already names it: the card then has no title of its own.
- **`schedule-words`** `SCHEDULE_WORDS`, `say`, `explainScheduleRefusal`, `stateWords`, `calendarWords`,
  `dateFieldWords`, `dateRangeWords`; **`appointment-tone`** `APPOINTMENT_TONE`; **`time-span-format`**
  `formatTimeSpan`, `INTL_LOCALE`; **`local-moment`** `toLocalMoment`, `fromLocalMoment`.

## License

Licença de Código Aberto Sharadox (Sharadox Open Source License), versão 0.3.0. See [LICENSE.md](LICENSE.md): the
[Portuguese text](source/license/portuguese.md) is the binding one, the [English translation](source/license/english.md)
is for convenience.
