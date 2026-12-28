import { expect, test } from "vitest";
import { formatTimeSpan } from "@sharadox/schedule-web-library/time-span-format";

test("writes a span in the company's time zone, summer time included", () => {
  const span = { startsAt: new Date("2027-03-29T08:00:00Z"), endsAt: new Date("2027-03-29T10:00:00Z") };
  expect(formatTimeSpan(span, "en", "Europe/Lisbon")).toBe("Mon, 29 Mar 2027, 09:00–11:00");
  expect(formatTimeSpan(span, "pt", "Europe/Lisbon")).toBe("segunda, 29/03/2027, 09:00–11:00");
  expect(formatTimeSpan({ ...span, endsAt: new Date("2027-03-30T08:00:00Z") }, "en", "Europe/Lisbon")).toBe(
    "Mon, 29 Mar 2027, 09:00 – Tue, 30 Mar 2027, 09:00",
  );
});
