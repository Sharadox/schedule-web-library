import type { AppointmentState, Weekday } from "@sharadox/schedule-web-library/schedule/type";

/** Every state of an appointment, in the order of its life. */
export const APPOINTMENT_STATES = [
  "tentative",
  "planned",
  "confirmed",
  "done",
  "canceled",
] as const satisfies readonly AppointmentState[];

/** The days of the week, Monday first. */
export const WEEKDAYS = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
] as const satisfies readonly Weekday[];

/** The most slots offered for one appointment at once. */
export const APPOINTMENT_SLOT_MAXIMUM = 10;

/** The longest reason for a cancelation. */
export const CANCEL_REASON_MAXIMUM_LENGTH = 2000;

/** The longest vehicle name. */
export const VEHICLE_NAME_MAXIMUM_LENGTH = 100;
