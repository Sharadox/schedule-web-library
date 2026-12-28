// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { ToastProvider } from "@sharadox/interface-web-library/toast";
import { SlotOfferForm } from "@sharadox/schedule-web-library/slot-offer-form";
import type { SlotOfferFormProperties } from "@sharadox/schedule-web-library/slot-offer-form/type";

afterEach(cleanup);

const SUGGESTED = [
  { startsAt: new Date("2027-03-29T10:00:00Z"), endsAt: new Date("2027-03-29T12:00:00Z") },
  { startsAt: new Date("2027-03-29T08:00:00Z"), endsAt: new Date("2027-03-29T10:00:00Z") },
];
const form = (properties: Partial<SlotOfferFormProperties>) => (
  <ToastProvider label="Communications" dismissLabel="Dismiss">
    <SlotOfferForm
      locale="en"
      timeZone="Europe/Lisbon"
      suggested={SUGGESTED}
      count={3}
      durationMinutes={120}
      onOffer={vi.fn(async () => null)}
      onClose={vi.fn()}
      {...properties}
    />
  </ToastProvider>
);

test("while the suggestions are on their way, the fields wait", () => {
  render(form({ suggested: new Promise(() => {}) }));
  expect((screen.getByRole("button", { name: "Offer" }) as HTMLButtonElement).disabled).toBe(true);
  expect(screen.getAllByRole("combobox", { name: "Time" })).toHaveLength(3);
});

test("fills the fields with the suggestions and offers the times filled in, earliest first", async () => {
  const onOffer = vi.fn(async () => null);
  const onClose = vi.fn();
  await act(async () => render(form({ suggested: Promise.resolve(SUGGESTED), onOffer, onClose })));
  const times = screen.getAllByRole("combobox", { name: "Time" });
  expect(times.map((time) => time.textContent)).toEqual(["11:00", "09:00", expect.any(String)]);
  // Move the second one to 14:00 there (13:00 UTC), one hour long, outside hours allowed.
  fireEvent.click(times[1]!);
  fireEvent.click(screen.getByRole("option", { name: "14:00" }));
  fireEvent.click(screen.getByRole("combobox", { name: "Duration" }));
  fireEvent.click(screen.getByRole("option", { name: "1 h" }));
  fireEvent.click(screen.getByRole("checkbox", { name: "Outside Working Hours" }));
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "Offer" })));
  expect(onOffer).toHaveBeenCalledWith(
    [
      { startsAt: new Date("2027-03-29T10:00:00Z"), endsAt: new Date("2027-03-29T11:00:00Z") },
      { startsAt: new Date("2027-03-29T13:00:00Z"), endsAt: new Date("2027-03-29T14:00:00Z") },
    ],
    true,
  );
  expect(onClose).toHaveBeenCalled();
  expect(screen.getByText("Times offered.")).toBeTruthy();
});

test("stays open when refused, and Cancel closes", async () => {
  const onOffer = vi.fn(async () => ({ reason: "time-past" }));
  const onClose = vi.fn();
  render(form({ onOffer, onClose, count: 1 }));
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "Offer" })));
  expect(onOffer).toHaveBeenCalledWith([{ startsAt: SUGGESTED[0]!.startsAt, endsAt: SUGGESTED[0]!.endsAt }], false);
  expect(onClose).not.toHaveBeenCalled();
  expect(screen.getByText("That time has passed.")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(onClose).toHaveBeenCalled();
});
