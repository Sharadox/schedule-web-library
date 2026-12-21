import type { ScreenAnswer } from "@sharadox/interface-web-library/screen-action/type";
import type { ScheduleLocale } from "@sharadox/schedule-web-library/schedule-words/type";
import type { Appointment } from "@sharadox/schedule-web-library/schedule/type";

export interface SlotPickerProperties {
  locale: ScheduleLocale;
  /** The company's time zone: times are shown on its wall clock (the visit's place). */
  timeZone: string;
  /** The appointment, or its promise. */
  appointment: Promise<Appointment> | Appointment;
  /** What the visit is ("Curtain Installation"). */
  title: string;
  /** The client's choice (`appointment-slot-choose`). */
  onChoose: (slotId: string) => Promise<ScreenAnswer>;
}
