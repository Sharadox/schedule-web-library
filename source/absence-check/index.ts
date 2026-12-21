import { parseIsoDate } from "@sharadox/interface-web-library/calendar-date";
import { ScheduleRefusal } from "@sharadox/schedule-web-library/schedule-refusal";

/**
 * Checks an absence's days: real dates (`yyyy-mm-dd`), the last on or after the first, at most a year apart. Refuses
 * `absence-invalid`.
 *
 * @example
 * checkAbsenceDays("2027-08-02", "2027-08-13");
 */
export function checkAbsenceDays(startsOn: string, endsOn: string): void {
  if (
    !parseIsoDate(startsOn) ||
    !parseIsoDate(endsOn) ||
    endsOn < startsOn ||
    Date.parse(endsOn) - Date.parse(startsOn) > 366 * 86_400_000
  ) {
    throw new ScheduleRefusal("absence-invalid");
  }
}
