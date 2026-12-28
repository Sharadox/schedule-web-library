import type { AppointmentState, ScheduleResources } from "@sharadox/schedule-web-library/schedule/type";

/** Which appointments to read. */
export interface AppointmentFilter extends ScheduleResources {
  ids?: readonly string[];
  /** Only those overlapping this time (`from` included, `to` excluded). */
  from?: Date;
  to?: Date;
  states?: readonly AppointmentState[];
}
