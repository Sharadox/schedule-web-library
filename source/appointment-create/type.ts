import type { ScheduleResources, TimeSpan } from "@sharadox/schedule-web-library/schedule/type";

/** A new appointment: where, what it books, and either its time or the slots the client chooses from. */
export type AppointmentInput = ScheduleResources & {
  /** The address (party-web-library's `address` row). */
  addressId: string;
  /** Book it even outside working hours (staff's choice; other conflicts still refuse). */
  outsideWorkingHours?: boolean;
} & ((TimeSpan & { slots?: undefined }) | { slots: readonly TimeSpan[]; startsAt?: undefined; endsAt?: undefined });
