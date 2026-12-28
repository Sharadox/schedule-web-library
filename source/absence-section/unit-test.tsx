// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { ToastProvider } from "@sharadox/interface-web-library/toast";
import { AbsenceSection } from "@sharadox/schedule-web-library/absence-section";
import type { AbsenceSectionProperties } from "@sharadox/schedule-web-library/absence-section/type";

afterEach(cleanup);

const list = (properties: Partial<AbsenceSectionProperties>) => (
  <ToastProvider label="Communications" dismissLabel="Dismiss">
    <AbsenceSection
      locale="en"
      absences={[
        { id: "x1", accountId: "p1", startsOn: "2027-08-02", endsOn: "2027-08-13" },
        { id: "x2", accountId: "gone", startsOn: "2027-12-24", endsOn: "2027-12-24" },
      ]}
      people={[
        { id: "p1", label: "Ana" },
        { id: "p2", label: "Rui" },
      ]}
      today="2027-01-04"
      onCreate={vi.fn(async () => null)}
      onUpdate={vi.fn(async () => null)}
      onDelete={vi.fn(async () => null)}
      {...properties}
    />
  </ToastProvider>
);

test("lists each absence's person and days", () => {
  render(list({}));
  expect(screen.getByText("Ana")).toBeTruthy();
  expect(screen.getByText("2 Aug 2027 – 13 Aug 2027")).toBeTruthy();
  expect(screen.getByText("24 Dec 2027")).toBeTruthy();
});

test("adds an absence for a person and days, edits its days and deletes it", async () => {
  const onCreate = vi.fn(async () => null);
  const onUpdate = vi.fn(async () => null);
  const onDelete = vi.fn(async () => null);
  render(list({ onCreate, onUpdate, onDelete }));
  fireEvent.click(screen.getByRole("button", { name: "Add Absence" }));
  fireEvent.click(screen.getByRole("combobox", { name: "Person" }));
  fireEvent.click(screen.getByRole("option", { name: "Rui" }));
  const form = screen.getByRole("combobox", { name: "Person" }).closest("form")!;
  form.querySelector<HTMLInputElement>('input[name="days-start"]')!.value = "2027-09-01";
  form.querySelector<HTMLInputElement>('input[name="days-end"]')!.value = "2027-09-03";
  await act(async () => fireEvent.submit(form));
  expect(onCreate).toHaveBeenCalledWith({ accountId: "p2", startsOn: "2027-09-01", endsOn: "2027-09-03" });
  fireEvent.click(within(screen.getByText("24 Dec 2027").closest("li")!).getByRole("button", { name: "Edit" }));
  const editing = document.querySelector<HTMLInputElement>('input[name="days-start"]')!.closest("form")!;
  expect(within(editing).queryByRole("combobox", { name: "Person" })).toBeNull();
  await act(async () => fireEvent.submit(editing));
  expect(onUpdate).toHaveBeenCalledWith({ absenceId: "x2", startsOn: "2027-12-24", endsOn: "2027-12-24" });
  await act(async () =>
    fireEvent.click(within(screen.getByText("Ana").closest("li")!).getByRole("button", { name: "Delete" })),
  );
  expect(onDelete).toHaveBeenCalledWith("x1");
});

test("with nobody to choose, the person starts empty", () => {
  render(list({ people: [], absences: [] }));
  fireEvent.click(screen.getByRole("button", { name: "Add Absence" }));
  expect(screen.getByRole("combobox", { name: "Person" })).toBeTruthy();
});

test("hideTitle: under a section heading that already says it, the card has no title of its own", async () => {
  await act(async () => render(list({ hideTitle: true })));
  expect(screen.queryByRole("heading", { name: "Absences" })).toBeNull();
});

test("a refused absence keeps its form open as chosen", async () => {
  const onUpdate = vi.fn(async () => ({ reason: "absence-overlap" }) as { reason: string } | null);
  render(list({ onUpdate }));
  fireEvent.click(within(screen.getByText("24 Dec 2027").closest("li")!).getByRole("button", { name: "Edit" }));
  const editing = document.querySelector<HTMLInputElement>('input[name="days-start"]')!.closest("form")!;
  await act(async () => fireEvent.submit(editing));
  expect(onUpdate).toHaveBeenCalled();
  expect(document.querySelector('input[name="days-start"]')).toBeTruthy();
});
