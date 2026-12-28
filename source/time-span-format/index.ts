import type { ScheduleLocale } from "@sharadox/schedule-web-library/schedule-words/type";
import type { TimeSpan } from "@sharadox/schedule-web-library/schedule/type";

/** The `Intl` language of a screen's locale. */
export const INTL_LOCALE: Record<ScheduleLocale, string> = { en: "en-GB", pt: "pt-PT" };

/**
 * A time span in words, read in the company's time zone: the day and both times ("Mon, 29 Mar 2027, 09:00–11:00"),
 * or both days when it ends on another.
 *
 * @example
 * formatTimeSpan({ startsAt, endsAt }, "pt", "Europe/Lisbon"); // "segunda, 29/03/2027, 09:00–11:00"
 */
export function formatTimeSpan({ startsAt, endsAt }: TimeSpan, locale: ScheduleLocale, timeZone: string): string {
  const language = INTL_LOCALE[locale];
  const day = new Intl.DateTimeFormat(language, {
    timeZone,
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  const time = new Intl.DateTimeFormat(language, { timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const [first, last] = [day.format(startsAt), day.format(endsAt)];
  return first === last
    ? `${first}, ${time.format(startsAt)}–${time.format(endsAt)}`
    : `${first}, ${time.format(startsAt)} – ${last}, ${time.format(endsAt)}`;
}
