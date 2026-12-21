import type { ScreenAnswer } from "@sharadox/interface-web-library/screen-action/type";
import type { ScheduleLocale } from "@sharadox/schedule-web-library/schedule-words/type";
import type { TimeSpan } from "@sharadox/schedule-web-library/schedule/type";

export interface AppointmentTimeFormProperties {
  locale: ScheduleLocale;
  /** The company's time zone: the field shows its wall clock. */
  timeZone: string;
  /** The time it starts with (the appointment's), if any. */
  startsAt?: Date;
  /** How long it lasts at first (the appointment's, or the configuration's slot length). */
  durationMinutes: number;
  /** The minutes between the times offered (15 unless told). */
  minuteStep?: number;
  /** Saves the time ("Set Time"); `outsideWorkingHours` when the person ticked it. */
  onSave: (span: TimeSpan, outsideWorkingHours: boolean) => Promise<ScreenAnswer>;
  /** Cancel pressed, or the time saved. */
  onClose: () => void;
}
