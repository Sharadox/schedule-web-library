import type { ScheduleConfiguration } from "@sharadox/schedule-web-library/schedule/type";

/**
 * A company in Lisbon working Monday to Friday, 09:00 to 18:00, offering three 2-hour slots: Luis Pires Decor's
 * rules, for tests.
 *
 * @example
 * await createAppointment(database, input, { configuration: TEST_SCHEDULE_CONFIGURATION, now: () => new Date("2027-01-01T00:00:00Z") });
 */
export const TEST_SCHEDULE_CONFIGURATION: ScheduleConfiguration = {
  timeZone: "Europe/Lisbon",
  workdays: ["monday", "tuesday", "wednesday", "thursday", "friday"],
  hours: ["09:00", "18:00"],
  slotMinutes: 120,
  slotsOffered: 3,
};
