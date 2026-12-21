import { expect, test } from "vitest";
import { appointmentCalendarEvent } from "@sharadox/schedule-web-library/appointment-calendar-event";
import type { Appointment, AppointmentState } from "@sharadox/schedule-web-library/schedule/type";

const appointment = (state: AppointmentState): Appointment => ({
  id: "0190f0b8-0000-7000-8000-000000000001",
  state,
  startsAt: new Date("2027-03-29T08:00:00Z"),
  endsAt: new Date("2027-03-29T10:00:00Z"),
  addressId: "0190f0b8-0000-7000-8000-00000000000a",
  teamIds: [],
  accountIds: [],
  vehicleIds: [],
  slots: [],
  canceledReason: null,
  createdAt: new Date("2027-03-01T00:00:00Z"),
  confirmedAt: null,
  doneAt: null,
  canceledAt: null,
  sequence: 7,
});

test("an appointment's event keeps its id, revision and state", () => {
  expect(
    appointmentCalendarEvent(appointment("confirmed"), {
      domain: "platform.example.com",
      summary: "Visit",
      location: "Rua A",
    }),
  ).toEqual({
    uid: "0190f0b8-0000-7000-8000-000000000001@platform.example.com",
    startsAt: new Date("2027-03-29T08:00:00Z"),
    endsAt: new Date("2027-03-29T10:00:00Z"),
    sequence: 7,
    status: "CONFIRMED",
    summary: "Visit",
    location: "Rua A",
  });
  const status = (state: AppointmentState) =>
    appointmentCalendarEvent(appointment(state), { domain: "d", summary: "Visit" }).status;
  expect(
    ["tentative", "planned", "confirmed", "done", "canceled"].map((state) => status(state as AppointmentState)),
  ).toEqual(["TENTATIVE", "TENTATIVE", "CONFIRMED", "CONFIRMED", "CANCELLED"]);
});
