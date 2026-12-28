import { expect, test } from "vitest";
import { checkAbsenceDays } from "@sharadox/schedule-web-library/absence-check";

test("an absence is from one real day to the same or a later one, up to a year", () => {
  expect(() => checkAbsenceDays("2027-08-02", "2027-08-02")).not.toThrow();
  expect(() => checkAbsenceDays("2028-01-01", "2028-12-31")).not.toThrow();
  for (const [start, end] of [
    ["2027-08-02", "2027-08-01"],
    ["2027-02-30", "2027-03-01"],
    ["2027-08-02", "08/03/2027"],
    ["2027-01-01", "2028-01-03"],
  ]) {
    expect(() => checkAbsenceDays(start!, end!)).toThrow("absence-invalid");
  }
});
