// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { ToastProvider } from "@sharadox/interface-web-library/toast";
import { TeamSection } from "@sharadox/schedule-web-library/team-section";
import type { TeamSectionProperties } from "@sharadox/schedule-web-library/team-section/type";

afterEach(cleanup);

const PEOPLE = [
  { id: "p1", label: "Ana" },
  { id: "p2", label: "Rui" },
];
const list = (properties: Partial<TeamSectionProperties>) => (
  <ToastProvider label="Communications" dismissLabel="Dismiss">
    <TeamSection
      locale="en"
      teams={[
        { id: "t1", identifier: "fitters", memberIds: ["p1", "gone"] },
        { id: "t2", identifier: "drivers", memberIds: [] },
      ]}
      people={PEOPLE}
      onCreate={vi.fn(async () => null)}
      onUpdate={vi.fn(async () => null)}
      onDelete={vi.fn(async () => null)}
      {...properties}
    />
  </ToastProvider>
);

test("while on their way, a skeleton and a disabled Add Team; none yet, the empty state", async () => {
  render(list({ teams: new Promise(() => {}) }));
  expect((screen.getByRole("button", { name: "Add Team" }) as HTMLButtonElement).disabled).toBe(true);
  expect(screen.getByRole("status", { name: "Loading…" })).toBeTruthy();
  cleanup();
  await act(async () => render(list({ teams: Promise.resolve([]) })));
  expect(screen.getByText("No Teams Yet")).toBeTruthy();
});

test("lists the teams with their names and members", () => {
  render(list({ teamLabel: (identifier) => identifier.toUpperCase() }));
  expect(screen.getByText("FITTERS")).toBeTruthy();
  expect(screen.getByText("Ana, gone")).toBeTruthy();
  expect(screen.getByText("No members yet.")).toBeTruthy();
});

test("adds a team at once with its members, and Cancel closes the form", async () => {
  const onCreate = vi.fn(async () => null);
  render(list({ onCreate }));
  fireEvent.click(screen.getByRole("button", { name: "Add Team" }));
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
  fireEvent.click(screen.getByRole("button", { name: "Add Team" }));
  fireEvent.change(screen.getByRole("textbox", { name: "Identifier" }), { target: { value: " sewers " } });
  fireEvent.click(screen.getByRole("checkbox", { name: "Rui" }));
  await act(async () => fireEvent.submit(screen.getByRole("textbox", { name: "Identifier" }).closest("form")!));
  expect(onCreate).toHaveBeenCalledWith({ identifier: "sewers", memberIds: ["p2"] });
  expect(screen.getByText("sewers")).toBeTruthy();
  expect(screen.getByText("Added.")).toBeTruthy();
});

test("edits a team in its place, and deletes one at once (back if refused)", async () => {
  const onUpdate = vi.fn(async () => null);
  const onDelete = vi.fn(async () => ({ reason: "team-in-use" }));
  render(list({ onUpdate, onDelete }));
  fireEvent.click(screen.getAllByRole("button", { name: "Edit" })[0]!);
  const identifier = screen.getByRole("textbox", { name: "Identifier" }) as HTMLInputElement;
  expect(identifier.value).toBe("fitters");
  expect((screen.getByRole("checkbox", { name: "Ana" }) as HTMLInputElement).checked).toBe(true);
  await act(async () => fireEvent.submit(identifier.closest("form")!));
  expect(onUpdate).toHaveBeenCalledWith({ teamId: "t1", identifier: "fitters", memberIds: ["p1"] });
  expect(screen.getByText("Saved.")).toBeTruthy();
  const drivers = screen.getByText("drivers").closest("li")!;
  await act(async () => fireEvent.click(within(drivers).getByRole("button", { name: "Delete" })));
  expect(onDelete).toHaveBeenCalledWith("t2");
  expect(screen.getByText("A visit books this team: take it off the visit first.")).toBeTruthy();
  expect(screen.getByText("drivers")).toBeTruthy();
});

test("each action shows only when given: without them, the teams read-only", () => {
  render(
    <ToastProvider label="Communications" dismissLabel="Dismiss">
      <TeamSection locale="en" teams={[{ id: "t1", identifier: "fitters", memberIds: ["p1"] }]} people={PEOPLE} />
    </ToastProvider>,
  );
  expect(screen.getByText("fitters")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Add Team" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Edit" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Delete" })).toBeNull();
  cleanup();
  const onUpdate = vi.fn(async () => null);
  render(list({ onCreate: undefined, onDelete: undefined, onUpdate }));
  expect(screen.queryByRole("button", { name: "Add Team" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Delete" })).toBeNull();
  expect(screen.getAllByRole("button", { name: "Edit" })).toHaveLength(2);
});

test("Add Team comes before the teams, in a row of its own, never beside them", () => {
  render(list({}));
  const button = screen.getByRole("button", { name: "Add Team" });
  expect(button.compareDocumentPosition(screen.getByRole("list")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(button.closest(".tools")).toBeTruthy();
});

test("hideTitle: under a section heading that already says it, the card has no title of its own", async () => {
  await act(async () => render(list({ hideTitle: true })));
  expect(screen.queryByRole("heading", { name: "Teams" })).toBeNull();
});

test("a refused add or edit keeps its form open as typed, Save waiting while the server answers", async () => {
  let answer: (value: { reason: string } | null) => void = () => {};
  const onCreate = vi.fn(() => new Promise<{ reason: string } | null>((resolve) => (answer = resolve)));
  const onUpdate = vi.fn(async () => ({ reason: "identifier-taken" }) as { reason: string } | null);
  render(list({ onCreate, onUpdate }));
  fireEvent.click(screen.getByRole("button", { name: "Add Team" }));
  fireEvent.change(screen.getByRole("textbox", { name: "Identifier" }), { target: { value: "sewers" } });
  fireEvent.click(screen.getByRole("checkbox", { name: "Rui" }));
  await act(async () => fireEvent.submit(screen.getByRole("textbox", { name: "Identifier" }).closest("form")!));
  // Shown at once, the form waiting.
  expect(screen.getByText("sewers")).toBeTruthy();
  expect(screen.getByRole("textbox", { name: "Identifier" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Saving…" })).toBeTruthy();
  await act(async () => answer({ reason: "identifier-taken" }));
  expect(screen.getByRole("button", { name: "Save" })).toBeTruthy();
  const identifier = screen.getByRole("textbox", { name: "Identifier" }) as HTMLInputElement;
  expect(identifier.value).toBe("sewers");
  expect((screen.getByRole("checkbox", { name: "Rui" }) as HTMLInputElement).checked).toBe(true);
  expect(screen.queryByText("sewers")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
  fireEvent.click(screen.getAllByRole("button", { name: "Edit" })[0]!);
  const edited = screen.getByRole("textbox", { name: "Identifier" }) as HTMLInputElement;
  fireEvent.change(edited, { target: { value: "drivers" } });
  await act(async () => fireEvent.submit(edited.closest("form")!));
  expect(onUpdate).toHaveBeenCalled();
  expect((screen.getByRole("textbox", { name: "Identifier" }) as HTMLInputElement).value).toBe("drivers");
});

test("an identifier another team has shows on the Identifier field and as a notification", async () => {
  const onCreate = vi.fn(async () => ({ reason: "identifier-taken" }) as { reason: string } | null);
  render(list({ onCreate }));
  fireEvent.click(screen.getByRole("button", { name: "Add Team" }));
  const identifier = screen.getByRole("textbox", { name: "Identifier" });
  fireEvent.change(identifier, { target: { value: "fitters-2" } });
  await act(async () => fireEvent.submit(identifier.closest("form")!));
  expect(identifier.getAttribute("aria-invalid")).toBe("true");
  expect(screen.getAllByText("Another team has that identifier.")).toHaveLength(2);
  // A refusal about no one field marks none.
  onCreate.mockImplementation(async () => ({ reason: "team-in-use" }));
  await act(async () => fireEvent.submit(identifier.closest("form")!));
  expect(identifier.getAttribute("aria-invalid")).toBeNull();
});
