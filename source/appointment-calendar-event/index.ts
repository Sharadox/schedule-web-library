import type { CalendarFileEvent } from "@sharadox/schedule-web-library/calendar-file-write/type";
import type { Appointment } from "@sharadox/schedule-web-library/schedule/type";

/**
 * An appointment as a calendar file's event: its id at the application's domain as the stable `UID`, its revision as
 * `SEQUENCE` (so a moved or canceled visit replaces the one in the client's calendar), its state as `STATUS`, and the
 * words the application gives (in the client's language).
 *
 * @example
 * appointmentCalendarEvent(appointment, { domain: "platform.luispiresdecor.com", summary: "Curtain Installation", location });
 */
export function appointmentCalendarEvent(
  appointment: Appointment,
  words: { domain: string } & Pick<CalendarFileEvent, "summary" | "description" | "location" | "url" | "organizer">,
): CalendarFileEvent {
  const { domain, ...rest } = words;
  const status =
    appointment.state === "canceled"
      ? "CANCELLED"
      : appointment.state === "confirmed" || appointment.state === "done"
        ? "CONFIRMED"
        : "TENTATIVE";
  return {
    uid: `${appointment.id}@${domain}`,
    startsAt: appointment.startsAt,
    endsAt: appointment.endsAt,
    sequence: appointment.sequence,
    status,
    ...rest,
  };
}
