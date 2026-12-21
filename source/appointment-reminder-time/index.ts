import type { Appointment } from "@sharadox/schedule-web-library/schedule/type";

/**
 * When an appointment's reminder is due: `hoursBefore` its start, once it is confirmed (null otherwise, or when that
 * time has passed). The application plans it with its reminders (reminder-web-library's `planReminder`, which moves
 * it out of quiet hours) on `appointment-confirmed`, and cancels it on `appointment-updated` or
 * `appointment-canceled`: this library only says when.
 *
 * @example
 * const dueAt = appointmentReminderTime(appointment, 24, new Date());
 * if (dueAt) await planReminder(transaction, { identifier: "appointment-reminder", subjectId: appointment.id, dueAt }, quiet);
 */
export function appointmentReminderTime(appointment: Appointment, hoursBefore: number, now: Date): Date | null {
  if (appointment.state !== "confirmed") return null;
  const dueAt = new Date(appointment.startsAt.getTime() - hoursBefore * 3_600_000);
  return dueAt > now ? dueAt : null;
}
