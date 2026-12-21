import type { ScheduleResources } from "@sharadox/schedule-web-library/schedule/type";

/** What free slots are looked for. */
export interface SlotRequest extends ScheduleResources {
  /** How long each slot lasts (the configuration's `slotMinutes` unless told). */
  durationMinutes?: number;
  /** How many to find (the configuration's `slotsOffered` unless told). */
  count?: number;
  /** The earliest start (the clock's now unless told, and never before it). */
  from?: Date;
  /** How many days ahead to look (60 unless told, at most 366). */
  days?: number;
  /** The appointment being offered, which is never in its own way. */
  exceptAppointmentId?: string;
}
