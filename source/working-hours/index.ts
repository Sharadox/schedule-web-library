import { zonedParts, zonedTime } from "@sharadox/time-web-library/zoned-time";
import type { ScheduleConfiguration, TimeSpan } from "@sharadox/schedule-web-library/schedule/type";

/** Minutes since midnight of an `hh:mm` time. */
const minutesOf = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));

/**
 * Whether a time span falls inside one working day: a workday in the company's time zone, from the start of its hours
 * to their end (the wall clock's, whatever the clocks did that night).
 *
 * @example
 * isWithinWorkingHours({ startsAt, endsAt }, { timeZone: "Europe/Lisbon", workdays: ["monday"], hours: ["09:00", "18:00"], … });
 */
export function isWithinWorkingHours(
  { startsAt, endsAt }: TimeSpan,
  { timeZone, workdays, hours }: ScheduleConfiguration,
): boolean {
  const start = zonedParts(startsAt, timeZone);
  const end = zonedParts(endsAt, timeZone);
  return (
    start.date === end.date &&
    workdays.includes(start.weekday) &&
    start.minutes >= minutesOf(hours[0]) &&
    end.minutes <= minutesOf(hours[1])
  );
}

/**
 * A day's working hours as instants (`date` is `yyyy-mm-dd` in the company's time zone), or null when it isn't a
 * workday.
 *
 * @example
 * workingDay("2027-03-28", configuration); // { startsAt: 2027-03-28T08:00Z, endsAt: 2027-03-28T17:00Z } in Lisbon
 */
export function workingDay(date: string, configuration: ScheduleConfiguration): TimeSpan | null {
  const startsAt = zonedTime(date, configuration.hours[0], configuration.timeZone);
  if (!configuration.workdays.includes(zonedParts(startsAt, configuration.timeZone).weekday)) return null;
  return { startsAt, endsAt: zonedTime(date, configuration.hours[1], configuration.timeZone) };
}
