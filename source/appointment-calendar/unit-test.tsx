// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { AppointmentCalendar } from "@sharadox/schedule-web-library/appointment-calendar";
import type { AppointmentCalendarProperties } from "@sharadox/schedule-web-library/appointment-calendar/type";
import type { Appointment, AppointmentState } from "@sharadox/schedule-web-library/schedule/type";

afterEach(cleanup);

const visit = (id: string, state: AppointmentState, extra: Partial<Appointment>) =>
  ({
    id,
    state,
    startsAt: new Date("2027-03-29T08:00:00Z"),
    endsAt: new Date("2027-03-29T10:00:00Z"),
    teamIds: [],
    accountIds: [],
    vehicleIds: [],
    ...extra,
  }) as Appointment;
const VISITS = [
  visit("a1", "confirmed", { teamIds: ["t1"] }),
  visit("a2", "planned", {
    vehicleIds: ["v1"],
    startsAt: new Date("2027-03-30T08:00:00Z"),
    endsAt: new Date("2027-03-30T09:00:00Z"),
  }),
  visit("a3", "tentative", {
    accountIds: ["p2"],
    startsAt: new Date("2027-03-31T08:00:00Z"),
    endsAt: new Date("2027-03-31T09:00:00Z"),
  }),
  visit("a4", "canceled", {
    teamIds: ["t1"],
    startsAt: new Date("2027-04-01T08:00:00Z"),
    endsAt: new Date("2027-04-01T09:00:00Z"),
  }),
];
const TITLES: Record<string, string> = { a1: "Install", a2: "Deliver", a3: "Collect", a4: "Canceled One" };
const calendar = (properties: Partial<AppointmentCalendarProperties>) => (
  <AppointmentCalendar
    locale="en"
    timeZone="Europe/Lisbon"
    appointments={VISITS}
    titleOf={(appointment) => TITLES[appointment.id]!}
    defaultDate="2027-03-29"
    today="2027-03-29"
    teams={[{ id: "t1", label: "Fitters", memberIds: ["p1"] }]}
    people={[
      { id: "p1", label: "Ana" },
      { id: "p2", label: "Rui" },
    ]}
    vehicles={[{ id: "v1", label: "Van" }]}
    {...properties}
  />
);
const shown = () =>
  ["Install", "Deliver", "Collect", "Canceled One"].filter((title) => screen.queryAllByText(title).length > 0);

test("shows the week's visits on the company's clock, canceled ones only when asked", () => {
  const { rerender } = render(calendar({}));
  expect(shown()).toEqual(["Install", "Deliver", "Collect"]);
  rerender(calendar({ showCanceled: true }));
  expect(shown()).toEqual(["Install", "Deliver", "Collect", "Canceled One"]);
});

test("filters by a team, a person (named or in a team) or a vehicle", () => {
  render(calendar({}));
  const choose = (name: string) => {
    fireEvent.click(screen.getByRole("combobox", { name: "Show" }));
    fireEvent.click(screen.getByRole("option", { name }));
  };
  choose("Teams · Fitters");
  expect(shown()).toEqual(["Install"]);
  choose("People · Ana");
  expect(shown()).toEqual(["Install"]);
  choose("People · Rui");
  expect(shown()).toEqual(["Collect"]);
  choose("Vehicles · Van");
  expect(shown()).toEqual(["Deliver"]);
  choose("All");
  expect(shown()).toEqual(["Install", "Deliver", "Collect"]);
});

test("opens a visit by link or by press; on their way, shows none; without choices, no filter", async () => {
  const onSelect = vi.fn();
  const { rerender } = render(calendar({ onSelect, teams: undefined, people: undefined, vehicles: undefined }));
  expect(screen.queryByRole("combobox", { name: "Show" })).toBeNull();
  fireEvent.click(screen.getAllByText("Deliver")[0]!);
  expect(onSelect).toHaveBeenCalledWith("a2");
  rerender(calendar({ hrefOf: (appointment) => `/en/schedule/${appointment.id}` }));
  expect(screen.getAllByText("Install")[0]!.closest("a")!.getAttribute("href")).toBe("/en/schedule/a1");
  cleanup();
  render(calendar({ appointments: new Promise(() => {}) }));
  expect(shown()).toEqual([]);
  cleanup();
  await act(async () => render(calendar({ appointments: Promise.resolve(VISITS) })));
  expect(shown()).toEqual(["Install", "Deliver", "Collect"]);
});
