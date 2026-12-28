import type { ScheduleResources } from "@sharadox/schedule-web-library/schedule/type";

/** What changes in an appointment: what is given replaces what was there (each list as a whole). */
export interface AppointmentUpdate extends ScheduleResources {
  appointmentId: string;
  /** A new time (both, or neither): staff setting it ends a tentative state and asks for a new confirmation. */
  startsAt?: Date;
  endsAt?: Date;
  addressId?: string;
  /** Book it even outside working hours. */
  outsideWorkingHours?: boolean;
}
