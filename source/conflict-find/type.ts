import type { ScheduleResources, TimeSpan } from "@sharadox/schedule-web-library/schedule/type";

/** A time asked for some people, teams and vehicles. */
export interface ConflictRequest extends TimeSpan, ScheduleResources {
  /** The appointment being moved, which is never in its own way. */
  exceptAppointmentId?: string;
  /** Whether a time outside working hours is a conflict (yes unless told). */
  workingHours?: boolean;
}
