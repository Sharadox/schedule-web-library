// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { ToastProvider } from "@sharadox/interface-web-library/toast";
import { AppointmentCard } from "@sharadox/schedule-web-library/appointment-card";
import type { AppointmentCardProperties } from "@sharadox/schedule-web-library/appointment-card/type";
import type { Appointment, AppointmentState } from "@sharadox/schedule-web-library/schedule/type";

afterEach(cleanup);

const visit = (state: AppointmentState, extra: Partial<Appointment> = {}): Appointment => ({
  id: "a1",
  state,
  startsAt: new Date("2027-03-29T08:00:00Z"),
  endsAt: new Date("2027-03-29T10:00:00Z"),
  addressId: "d1",
  teamIds: ["t1"],
  accountIds: [],
  vehicleIds: ["v1", "v2"],
  slots: [],
  canceledReason: null,
  createdAt: new Date("2027-03-01T00:00:00Z"),
  confirmedAt: null,
  doneAt: null,
  canceledAt: null,
  sequence: 0,
  ...extra,
});
const card = (properties: Partial<AppointmentCardProperties>) => (
  <ToastProvider label="Communications" dismissLabel="Dismiss">
    <AppointmentCard
      locale="en"
      timeZone="Europe/Lisbon"
      appointment={visit("planned")}
      title="Curtain Installation"
      durationMinutes={120}
      slotsOffered={2}
      names={{ teams: { t1: "Fitters" }, vehicles: { v1: "Van" } }}
      {...properties}
    />
  </ToastProvider>
);
const button = (name: string) => screen.queryByRole("button", { name }) as HTMLButtonElement | null;

test("while on its way, the card with skeletons and no actions", () => {
  render(card({ appointment: new Promise(() => {}), onConfirm: vi.fn() }));
  expect(screen.getByRole("heading", { name: "Curtain Installation" })).toBeTruthy();
  expect(screen.getByRole("status", { name: "Loading…" })).toBeTruthy();
  expect(button("Confirm")).toBeNull();
});

test("shows the state, the time on the company's wall clock and what it books", async () => {
  await act(async () => render(card({ appointment: Promise.resolve(visit("planned")), address: "Rua A, 1" })));
  expect(screen.getByText("To Confirm")).toBeTruthy();
  expect(screen.getByText("Mon, 29 Mar 2027, 09:00–11:00")).toBeTruthy();
  expect(screen.getByText("Rua A, 1")).toBeTruthy();
  expect(screen.getByText("Fitters")).toBeTruthy();
  expect(screen.getByText("Van, v2")).toBeTruthy();
  expect(screen.getByText("None")).toBeTruthy();
});

test("Confirm shows at once and stays; a refused Mark Done goes back", async () => {
  const onConfirm = vi.fn(async () => null);
  const { rerender } = render(card({ onConfirm }));
  await act(async () => fireEvent.click(button("Confirm")!));
  expect(screen.getByText("Confirmed")).toBeTruthy();
  expect(screen.getByText("Confirmed.")).toBeTruthy();
  const onFinish = vi.fn(async () => ({ reason: "appointment-not-confirmed" }));
  rerender(card({ appointment: visit("confirmed"), onFinish }));
  await act(async () => fireEvent.click(button("Mark Done")!));
  expect(screen.getByText("Confirm the visit first.")).toBeTruthy();
  expect(screen.getByText("Confirmed")).toBeTruthy();
  // A closed visit has no actions.
  rerender(card({ appointment: visit("done"), onFinish, onCancel: vi.fn() }));
  expect(screen.getByText("Done")).toBeTruthy();
  expect(button("Cancel Visit")).toBeNull();
});

test("a tentative visit lists its offered times", () => {
  const slots = [
    { id: "s1", startsAt: new Date("2027-03-30T08:00:00Z"), endsAt: new Date("2027-03-30T10:00:00Z"), chosen: false },
  ];
  render(card({ appointment: visit("tentative", { slots }) }));
  expect(screen.getByText("Waiting for a Choice")).toBeTruthy();
  expect(screen.getByText("Tue, 30 Mar 2027, 09:00–11:00")).toBeTruthy();
});

test("Cancel Visit asks why, then cancels at once", async () => {
  const onCancel = vi.fn(async () => null);
  render(card({ onCancel }));
  const opener = () => screen.getAllByRole("button", { name: "Cancel Visit" })[0]!;
  fireEvent.click(opener());
  const dialog = screen.getByRole("dialog", { name: "Cancel Visit" });
  fireEvent.click(within(dialog).getByRole("button", { name: "Keep Visit" }));
  fireEvent.click(opener());
  const again = screen.getByRole("dialog", { name: "Cancel Visit" });
  fireEvent.change(within(again).getByRole("textbox", { name: "Reason" }), { target: { value: "  Away.  " } });
  await act(async () => fireEvent.submit(within(again).getByRole("textbox", { name: "Reason" }).closest("form")!));
  expect(onCancel).toHaveBeenCalledWith("Away.");
  expect(screen.getByText("Canceled")).toBeTruthy();
});

test("Offer Slots opens the offer with the suggestions, Set Time the time form", async () => {
  const onOfferSlots = vi.fn(async () => null);
  const onSetTime = vi.fn(async () => null);
  const suggestSlots = vi.fn(async () => [
    { startsAt: new Date("2027-03-31T08:00:00Z"), endsAt: new Date("2027-03-31T10:00:00Z") },
  ]);
  render(card({ onOfferSlots, onSetTime, suggestSlots }));
  await act(async () => fireEvent.click(button("Offer Slots")!));
  const offer = screen.getByRole("dialog", { name: "Offer Slots" });
  expect(within(offer).getAllByRole("combobox", { name: "Time" })).toHaveLength(2);
  await act(async () => fireEvent.click(within(offer).getByRole("button", { name: "Offer" })));
  expect(onOfferSlots).toHaveBeenCalledWith(
    [{ startsAt: new Date("2027-03-31T08:00:00Z"), endsAt: new Date("2027-03-31T10:00:00Z") }],
    false,
  );
  fireEvent.click(button("Set Time")!);
  const time = screen.getByRole("dialog", { name: "Set Time" });
  await act(async () => fireEvent.click(within(time).getByRole("button", { name: "Save" })));
  expect(onSetTime).toHaveBeenCalledWith(
    { startsAt: new Date("2027-03-29T08:00:00Z"), endsAt: new Date("2027-03-29T10:00:00Z") },
    false,
  );
});

test("Offer Slots without suggestions starts empty", async () => {
  render(card({ onOfferSlots: vi.fn(async () => null) }));
  await act(async () => fireEvent.click(button("Offer Slots")!));
  expect(
    (
      within(screen.getByRole("dialog", { name: "Offer Slots" })).getByRole("button", {
        name: "Offer",
      }) as HTMLButtonElement
    ).disabled,
  ).toBe(true);
});
