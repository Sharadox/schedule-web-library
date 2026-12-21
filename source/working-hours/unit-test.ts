import { expect, test } from "vitest";
import { isWithinWorkingHours, workingDay } from "@sharadox/schedule-web-library/working-hours";
import type { ScheduleConfiguration } from "@sharadox/schedule-web-library/schedule/type";

const LISBON: ScheduleConfiguration = {
  timeZone: "Europe/Lisbon",
  workdays: ["monday", "tuesday", "wednesday", "thursday", "friday", "sunday"],
  hours: ["09:00", "18:00"],
  slotMinutes: 120,
  slotsOffered: 3,
};
const span = (start: string, end: string) => ({ startsAt: new Date(start), endsAt: new Date(end) });

test("a time is within working hours on a workday, read in the company's time zone", () => {
  // Winter: Lisbon is on UTC.
  expect(isWithinWorkingHours(span("2027-01-04T09:00:00Z", "2027-01-04T18:00:00Z"), LISBON)).toBe(true);
  expect(isWithinWorkingHours(span("2027-01-04T08:59:00Z", "2027-01-04T11:00:00Z"), LISBON)).toBe(false);
  expect(isWithinWorkingHours(span("2027-01-04T16:00:00Z", "2027-01-04T18:01:00Z"), LISBON)).toBe(false);
  // Summer: an hour ahead, so 09:00 there is 08:00 UTC.
  expect(isWithinWorkingHours(span("2027-07-05T08:00:00Z", "2027-07-05T10:00:00Z"), LISBON)).toBe(true);
  expect(isWithinWorkingHours(span("2027-07-05T16:00:00Z", "2027-07-05T18:00:00Z"), LISBON)).toBe(false);
  // Saturday isn't a workday; across midnight is never one working day.
  expect(isWithinWorkingHours(span("2027-01-09T10:00:00Z", "2027-01-09T12:00:00Z"), LISBON)).toBe(false);
  expect(isWithinWorkingHours(span("2027-01-04T17:00:00Z", "2027-01-05T09:30:00Z"), LISBON)).toBe(false);
});

test("the days the clocks change keep the wall clock's hours", () => {
  // 2027-03-28: Lisbon goes from 01:00 to 02:00, so 09:00 is already 08:00 UTC.
  expect(isWithinWorkingHours(span("2027-03-28T08:00:00Z", "2027-03-28T17:00:00Z"), LISBON)).toBe(true);
  expect(isWithinWorkingHours(span("2027-03-28T07:30:00Z", "2027-03-28T09:00:00Z"), LISBON)).toBe(false);
  // 2027-10-31: back from 02:00 to 01:00, so 09:00 is 09:00 UTC again.
  expect(isWithinWorkingHours(span("2027-10-31T09:00:00Z", "2027-10-31T18:00:00Z"), LISBON)).toBe(true);
  expect(isWithinWorkingHours(span("2027-10-31T08:30:00Z", "2027-10-31T10:00:00Z"), LISBON)).toBe(false);
});

test("a working day's start and end as instants, or null on a day off", () => {
  expect(workingDay("2027-03-28", LISBON)).toEqual(span("2027-03-28T08:00:00Z", "2027-03-28T17:00:00Z"));
  expect(workingDay("2027-03-27", LISBON)).toBeNull();
});
