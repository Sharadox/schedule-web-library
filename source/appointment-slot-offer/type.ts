import type { ScheduleResources, TimeSpan } from "@sharadox/schedule-web-library/schedule/type";

/** Slots offered for an appointment, for the client to choose one. */
export interface SlotOffer {
  appointmentId: string;
  /** From 1 to `APPOINTMENT_SLOT_MAXIMUM`, each starting at a different time. */
  slots: readonly TimeSpan[];
  /** Offer times outside working hours too (other conflicts still refuse). */
  outsideWorkingHours?: boolean;
}

/** What `writeSlots` is given: the offer and what the appointment books. */
export type SlotWrite = SlotOffer & ScheduleResources;
