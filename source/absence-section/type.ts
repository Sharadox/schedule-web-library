import type { ScreenAnswer } from "@sharadox/interface-web-library/screen-action/type";
import type { CalendarResource } from "@sharadox/schedule-web-library/appointment-calendar/type";
import type { ScheduleLocale } from "@sharadox/schedule-web-library/schedule-words/type";
import type { Absence } from "@sharadox/schedule-web-library/schedule/type";

export interface AbsenceSectionProperties {
  locale: ScheduleLocale;
  absences: Promise<readonly Absence[]> | readonly Absence[];
  /** The staff, with their names. */
  people: readonly CalendarResource[];
  /** Today, in the company's time zone (an ISO date): no absence starts before it. */
  today?: string;
  onCreate: (absence: { accountId: string; startsOn: string; endsOn: string }) => Promise<ScreenAnswer>;
  onUpdate: (absence: { absenceId: string; startsOn: string; endsOn: string }) => Promise<ScreenAnswer>;
  onDelete: (absenceId: string) => Promise<ScreenAnswer>;
  /** Draws the card without its own title, for a page whose section heading already says it. */
  hideTitle?: boolean;
}
