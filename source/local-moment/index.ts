import { zonedParts, zonedTime } from "@sharadox/time-web-library/zoned-time";

/**
 * An instant as the company's wall clock (`yyyy-mm-ddThh:mm`), what a `DateTimeField` holds.
 *
 * @example
 * toLocalMoment(new Date("2027-03-29T08:00:00Z"), "Europe/Lisbon"); // "2027-03-29T09:00"
 */
export function toLocalMoment(instant: Date, timeZone: string): string {
  const { date, minutes } = zonedParts(instant, timeZone);
  return `${date}T${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

/**
 * The instant of the company's wall clock (`yyyy-mm-ddThh:mm`), or null when it isn't one.
 *
 * @example
 * fromLocalMoment("2027-03-29T09:00", "Europe/Lisbon"); // 2027-03-29T08:00:00.000Z
 */
export function fromLocalMoment(moment: string, timeZone: string): Date | null {
  try {
    return zonedTime(moment.slice(0, 10), moment.slice(11), timeZone);
  } catch {
    return null;
  }
}
