import type { StatusTone } from "@sharadox/interface-web-library/status-badge/type";
import type { AppointmentState } from "@sharadox/schedule-web-library/schedule/type";

/**
 * Each appointment state's tone, as a status badge's or a calendar event's: waiting is a warning, to confirm is in
 * progress, confirmed is a success, done is neutral, canceled is danger.
 *
 * @example
 * <StatusBadge tone={APPOINTMENT_TONE[appointment.state]}>…</StatusBadge>
 */
export const APPOINTMENT_TONE: Record<AppointmentState, StatusTone> = {
  tentative: "warning",
  planned: "accent",
  confirmed: "success",
  done: "neutral",
  canceled: "danger",
};
