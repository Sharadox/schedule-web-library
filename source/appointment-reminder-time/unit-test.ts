import { expect, test } from "vitest";
import { appointmentReminderTime } from "@sharadox/schedule-web-library/appointment-reminder-time";
import type { Appointment } from "@sharadox/schedule-web-library/schedule/type";

const visit = { state: "confirmed", startsAt: new Date("2027-03-29T08:00:00Z") } as Appointment;

test("a confirmed appointment's reminder is due hours before it, unless that has passed", () => {
  expect(appointmentReminderTime(visit, 24, new Date("2027-03-01T00:00:00Z"))).toEqual(
    new Date("2027-03-28T08:00:00Z"),
  );
  expect(appointmentReminderTime(visit, 24, new Date("2027-03-28T09:00:00Z"))).toBeNull();
  expect(appointmentReminderTime({ ...visit, state: "planned" }, 24, new Date("2027-03-01T00:00:00Z"))).toBeNull();
});
