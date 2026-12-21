import type { CalendarView } from "@sharadox/interface-web-library/calendar/type";
import type { ScheduleLocale } from "@sharadox/schedule-web-library/schedule-words/type";
import type { Appointment } from "@sharadox/schedule-web-library/schedule/type";

/** Something to show the calendar of: a team (with its members), a person or a vehicle. */
export interface CalendarResource {
  id: string;
  /** Its name, in the reader's language. */
  label: string;
  /** A team's members, so a person's calendar shows their team's visits. */
  memberIds?: readonly string[];
}

export interface AppointmentCalendarProperties {
  locale: ScheduleLocale;
  /** The company's time zone: the calendar's days and hours. */
  timeZone: string;
  /** The period's appointments (the application lists them for the view's days), or their promise. */
  appointments: Promise<readonly Appointment[]> | readonly Appointment[];
  /** An appointment's title on the calendar ("Delivery · Job 1024"). */
  titleOf: (appointment: Appointment) => string;
  /** Where an appointment opens; otherwise `onSelect`. */
  hrefOf?: (appointment: Appointment) => string;
  onSelect?: (appointmentId: string) => void;
  /** The filter's choices: show everything, or one team's, person's or vehicle's. */
  teams?: readonly CalendarResource[];
  people?: readonly CalendarResource[];
  vehicles?: readonly CalendarResource[];
  /** Show canceled visits too (hidden unless told). */
  showCanceled?: boolean;
  /** The interface calendar's view and day, kept by the parent or by the calendar (see `CalendarProperties`). */
  view?: CalendarView;
  defaultView?: CalendarView;
  onViewChange?: (view: CalendarView) => void;
  date?: string;
  defaultDate?: string;
  onDateChange?: (date: string) => void;
  today?: string;
}
