// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { ToastProvider } from "@sharadox/interface-web-library/toast";
import { SlotPicker } from "@sharadox/schedule-web-library/slot-picker";
import type { SlotPickerProperties } from "@sharadox/schedule-web-library/slot-picker/type";
import type { Appointment } from "@sharadox/schedule-web-library/schedule/type";

afterEach(cleanup);

const SLOTS = [
  { id: "s1", startsAt: new Date("2027-03-29T08:00:00Z"), endsAt: new Date("2027-03-29T10:00:00Z"), chosen: false },
  { id: "s2", startsAt: new Date("2027-03-30T13:00:00Z"), endsAt: new Date("2027-03-30T15:00:00Z"), chosen: false },
];
const visit = (extra: Partial<Appointment> = {}) =>
  ({
    id: "a1",
    state: "tentative",
    startsAt: SLOTS[0]!.startsAt,
    endsAt: SLOTS[0]!.endsAt,
    slots: SLOTS,
    ...extra,
  }) as Appointment;
const picker = (properties: Partial<SlotPickerProperties>) => (
  <ToastProvider label="Communications" dismissLabel="Dismiss">
    <SlotPicker
      locale="en"
      timeZone="Europe/Lisbon"
      appointment={visit()}
      title="Curtain Installation"
      onChoose={vi.fn(async () => null)}
      {...properties}
    />
  </ToastProvider>
);

test("while on its way, a skeleton and a disabled Confirm", () => {
  render(picker({ appointment: new Promise(() => {}) }));
  expect(screen.getByRole("status", { name: "Loading…" })).toBeTruthy();
  expect((screen.getByRole("button", { name: "Confirm This Time" }) as HTMLButtonElement).disabled).toBe(true);
});

test("the client picks a time and confirms it at once", async () => {
  const onChoose = vi.fn(async () => null);
  await act(async () => render(picker({ appointment: Promise.resolve(visit()), onChoose })));
  const confirm = screen.getByRole("button", { name: "Confirm This Time" }) as HTMLButtonElement;
  expect(confirm.disabled).toBe(true);
  const tuesday = screen.getByRole("button", { name: "Tue, 30 Mar 2027, 14:00–16:00" });
  fireEvent.click(tuesday);
  expect(tuesday.getAttribute("aria-pressed")).toBe("true");
  await act(async () => fireEvent.click(confirm));
  expect(onChoose).toHaveBeenCalledWith("s2");
  expect(screen.getByText("Confirmed")).toBeTruthy();
  expect(screen.getByText("Tue, 30 Mar 2027, 14:00–16:00")).toBeTruthy();
  expect(screen.getByText("Your visit is confirmed.")).toBeTruthy();
});

test("a refused choice goes back with the reason", async () => {
  render(picker({ onChoose: vi.fn(async () => ({ reason: "appointment-conflict" })) }));
  fireEvent.click(screen.getByRole("button", { name: "Mon, 29 Mar 2027, 09:00–11:00" }));
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "Confirm This Time" })));
  expect(screen.getByText("That time doesn't work.")).toBeTruthy();
  expect(screen.getByRole("heading", { name: "Choose a Time" })).toBeTruthy();
});

test("without slots, says new times will come; a visit not waiting shows its state", () => {
  const { rerender } = render(picker({ appointment: visit({ slots: [] }) }));
  expect(screen.getByText("No Times to Choose")).toBeTruthy();
  rerender(picker({ appointment: visit({ state: "canceled" }) }));
  expect(screen.getByText("Canceled")).toBeTruthy();
  expect(screen.getByText("Mon, 29 Mar 2027, 09:00–11:00")).toBeTruthy();
});

test("a time's words never wrap inside a part: on a narrow screen it breaks only between its day, date and hours", async () => {
  await act(async () => render(picker({ appointment: Promise.resolve(visit()) })));
  const monday = screen.getByRole("button", { name: "Mon, 29 Mar 2027, 09:00–11:00" });
  expect([...monday.querySelectorAll("[data-slot-part]")].map((part) => part.textContent)).toEqual([
    "Mon, ",
    "29 Mar 2027, ",
    "09:00–11:00",
  ]);
});
