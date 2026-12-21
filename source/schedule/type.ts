import type { Kysely } from "kysely";
import type { Weekday } from "@sharadox/time-web-library/zoned-time/type";
import type { ScheduleDatabase } from "@sharadox/schedule-web-library/schedule-database/type";

export type { Weekday };

/**
 * Where an appointment is in its life: `tentative` (slots offered, none chosen yet), `planned` (a time set, not yet
 * confirmed), `confirmed` (a slot chosen by the client, or a time confirmed by staff), `done`, or `canceled`.
 */
export type AppointmentState = "tentative" | "planned" | "confirmed" | "done" | "canceled";

/** A time span: an instant it starts and one it ends (after it starts). */
export interface TimeSpan {
  startsAt: Date;
  endsAt: Date;
}

/** A time offered to the client for an appointment. */
export interface AppointmentSlot extends TimeSpan {
  id: string;
  /** Whether the client chose it. */
  chosen: boolean;
}

/** An appointment (a collection, a delivery, an installation: a visit), with what it books. */
export interface Appointment extends TimeSpan {
  id: string;
  state: AppointmentState;
  /** The address it happens at (a row of party-web-library's `address`). */
  addressId: string;
  teamIds: string[];
  /** People booked by name, besides the members of its teams. */
  accountIds: string[];
  vehicleIds: string[];
  /** The slots offered, earliest first (the chosen one marked). */
  slots: AppointmentSlot[];
  /** Why it was canceled, once it was. */
  canceledReason: string | null;
  createdAt: Date;
  confirmedAt: Date | null;
  doneAt: Date | null;
  canceledAt: Date | null;
  /** The revision for calendar files (`SEQUENCE`): grows with every change. */
  sequence: number;
}

/** A team (fitters, drivers) and its members' Accounts. */
export interface Team {
  id: string;
  /** Kebab-case; its words come from the application's configuration. */
  identifier: string;
  memberIds: string[];
}

/** A vehicle of the company's. */
export interface Vehicle {
  id: string;
  name: string;
  plate: string;
  /** Out of the fleet: kept for its history, booked no more. */
  retired: boolean;
}

/** Holidays or leave: whole days (`yyyy-mm-dd`, in the company's time zone), first and last included. */
export interface Absence {
  id: string;
  accountId: string;
  startsOn: string;
  endsOn: string;
}

/** When the company works and how it offers times (a platform configuration's `scheduling`, with its time zone). */
export interface ScheduleConfiguration {
  /** The company's time zone (`Europe/Lisbon`): working hours, days and absences are read there. */
  timeZone: string;
  /** The days it works. */
  workdays: readonly Weekday[];
  /** The working day's start and end, `hh:mm` (24-hour), in the time zone. */
  hours: readonly [string, string];
  /** How long a slot lasts, and the step between slots, in minutes. */
  slotMinutes: number;
  /** How many slots are offered to a client at once. */
  slotsOffered: number;
}

/** What happened to an appointment (past tense), for the application to act on (emails, reminders, the feed). */
export type ScheduleEventName =
  | "appointment-created"
  | "appointment-updated"
  | "appointment-slots-offered"
  | "appointment-slot-chosen"
  | "appointment-confirmed"
  | "appointment-canceled"
  | "appointment-finished";

export interface ScheduleEvent {
  name: ScheduleEventName;
  /** The appointment as it is after the change. */
  appointment: Appointment;
}

/** What the appointment functions are given: the company's rules, the clock, and what to do after each change. */
export interface ScheduleOptions {
  configuration: ScheduleConfiguration;
  /** The clock (the real one unless told): slots can't be offered or chosen in the past. */
  now?: () => Date;
  /**
   * Called in the change's own transaction once it is written: where an application plans reminders (an appointment's
   * reminder before it starts, through reminder-web-library), sends emails and refreshes its caches. A throw undoes the
   * change.
   */
  onEvent?: (event: ScheduleEvent, transaction: Kysely<ScheduleDatabase>) => Promise<void>;
}

/** The people, teams and vehicles a time is asked for. */
export interface ScheduleResources {
  teamIds?: readonly string[];
  accountIds?: readonly string[];
  vehicleIds?: readonly string[];
}

/** Why a time doesn't work. */
export type Conflict =
  | { kind: "team"; teamId: string; appointmentId: string }
  | { kind: "person"; accountId: string; appointmentId: string }
  | { kind: "vehicle"; vehicleId: string; appointmentId: string }
  | { kind: "absence"; accountId: string; absenceId: string }
  | { kind: "vehicle-retired"; vehicleId: string }
  | { kind: "working-hours" };
