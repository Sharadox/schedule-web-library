// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { ToastProvider } from "@sharadox/interface-web-library/toast";
import { AppointmentTimeForm } from "@sharadox/schedule-web-library/appointment-time-form";
import type { AppointmentTimeFormProperties } from "@sharadox/schedule-web-library/appointment-time-form/type";

afterEach(cleanup);

const form = (properties: Partial<AppointmentTimeFormProperties>) => (
  <ToastProvider label="Communications" dismissLabel="Dismiss">
    <AppointmentTimeForm
      locale="en"
      timeZone="Europe/Lisbon"
      durationMinutes={120}
      onSave={vi.fn(async () => null)}
      onClose={vi.fn()}
      {...properties}
    />
  </ToastProvider>
);

test("saves the start on the company's wall clock, the duration chosen and outside hours, then closes", async () => {
  const onSave = vi.fn(async () => null);
  const onClose = vi.fn();
  render(form({ startsAt: new Date("2027-03-29T08:00:00Z"), onSave, onClose }));
  // Lisbon's summer: 08:00 UTC is 09:00 there.
  expect(screen.getByRole("combobox", { name: "Time" }).textContent).toBe("09:00");
  fireEvent.click(screen.getByRole("combobox", { name: "Duration" }));
  fireEvent.click(screen.getByRole("option", { name: "1 h 30 min" }));
  fireEvent.click(screen.getByRole("checkbox", { name: "Outside Working Hours" }));
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "Save" })));
  expect(onSave).toHaveBeenCalledWith(
    { startsAt: new Date("2027-03-29T08:00:00Z"), endsAt: new Date("2027-03-29T09:30:00Z") },
    true,
  );
  expect(onClose).toHaveBeenCalled();
  expect(screen.getByText("Saved.")).toBeTruthy();
});

test("waits for a day and a time, stays open when refused, and Cancel closes", async () => {
  const onSave = vi.fn(async () => ({ reason: "appointment-conflict" }));
  const onClose = vi.fn();
  render(form({ onSave, onClose, durationMinutes: 45 }));
  const save = screen.getByRole("button", { name: "Save" }) as HTMLButtonElement;
  expect(save.disabled).toBe(true);
  fireEvent.change(screen.getByRole("textbox", { name: "Start" }), { target: { value: "04/01/2027" } });
  fireEvent.click(screen.getByRole("combobox", { name: "Time" }));
  fireEvent.click(screen.getByRole("option", { name: "10:15" }));
  expect(screen.getByRole("combobox", { name: "Duration" }).textContent).toBe("45 min");
  await act(async () => fireEvent.click(save));
  expect(onSave).toHaveBeenCalledWith(
    { startsAt: new Date("2027-01-04T10:15:00Z"), endsAt: new Date("2027-01-04T11:00:00Z") },
    false,
  );
  expect(onClose).not.toHaveBeenCalled();
  expect(screen.getByText("That time doesn't work.")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(onClose).toHaveBeenCalled();
});
