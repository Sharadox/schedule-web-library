import type { ScreenAnswer } from "@sharadox/interface-web-library/screen-action/type";
import type { ScheduleLocale } from "@sharadox/schedule-web-library/schedule-words/type";
import type { Appointment, TimeSpan } from "@sharadox/schedule-web-library/schedule/type";

/** The names of what an appointment books, by id (the application reads them: teams' words, people, vehicles). */
export interface ScheduleNames {
  teams?: Readonly<Record<string, string>>;
  people?: Readonly<Record<string, string>>;
  vehicles?: Readonly<Record<string, string>>;
}

export interface AppointmentCardProperties {
  locale: ScheduleLocale;
  /** The company's time zone: times are shown on its wall clock. */
  timeZone: string;
  /** The appointment, or its promise (the card shows at once, its values streaming in). */
  appointment: Promise<Appointment> | Appointment;
  /** What the visit is, in Title Case ("Curtain Installation · Job 1024"). */
  title: string;
  /** The address, in words. */
  address?: string;
  names?: ScheduleNames;
  /** The configuration's slot length and number of slots offered. */
  durationMinutes: number;
  slotsOffered: number;
  /** Free slots to fill the offer with (`appointment-slot-suggest`). */
  suggestSlots?: () => Promise<readonly TimeSpan[]>;
  /** Each action shows its button when given (and when the state allows it). */
  onConfirm?: () => Promise<ScreenAnswer>;
  onFinish?: () => Promise<ScreenAnswer>;
  onCancel?: (reason: string) => Promise<ScreenAnswer>;
  onOfferSlots?: (slots: TimeSpan[], outsideWorkingHours: boolean) => Promise<ScreenAnswer>;
  onSetTime?: (span: TimeSpan, outsideWorkingHours: boolean) => Promise<ScreenAnswer>;
}
