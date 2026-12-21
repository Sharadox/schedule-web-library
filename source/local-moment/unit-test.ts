import { expect, test } from "vitest";
import { fromLocalMoment, toLocalMoment } from "@sharadox/schedule-web-library/local-moment";

test("turns instants into the company's wall clock and back, on the days the clocks change", () => {
  expect(toLocalMoment(new Date("2027-03-29T08:00:00Z"), "Europe/Lisbon")).toBe("2027-03-29T09:00");
  expect(toLocalMoment(new Date("2027-01-04T09:05:00Z"), "Europe/Lisbon")).toBe("2027-01-04T09:05");
  expect(fromLocalMoment("2027-03-28T09:00", "Europe/Lisbon")).toEqual(new Date("2027-03-28T08:00:00Z"));
  expect(fromLocalMoment("2027-10-31T09:00", "Europe/Lisbon")).toEqual(new Date("2027-10-31T09:00:00Z"));
  expect(fromLocalMoment("", "Europe/Lisbon")).toBeNull();
});
