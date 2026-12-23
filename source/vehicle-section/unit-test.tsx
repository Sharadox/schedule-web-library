// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { ToastProvider } from "@sharadox/interface-web-library/toast";
import { VehicleSection } from "@sharadox/schedule-web-library/vehicle-section";
import type { VehicleSectionProperties } from "@sharadox/schedule-web-library/vehicle-section/type";

afterEach(cleanup);

const list = (properties: Partial<VehicleSectionProperties>) => (
  <ToastProvider label="Communications" dismissLabel="Dismiss">
    <VehicleSection
      locale="pt"
      vehicles={[
        { id: "v1", name: "Carrinha", plate: "AA-00-BB", retired: false },
        { id: "v2", name: "Antiga", plate: "OLD-1", retired: true },
      ]}
      onCreate={vi.fn(async () => null)}
      onUpdate={vi.fn(async () => null)}
      onDelete={vi.fn(async () => null)}
      {...properties}
    />
  </ToastProvider>
);

test("lists the fleet in Portuguese, a retired vehicle marked and not editable", () => {
  render(list({}));
  expect(screen.getByRole("heading", { name: "Viaturas" })).toBeTruthy();
  expect(screen.getByText("Retirada")).toBeTruthy();
  expect(within(screen.getByText("Antiga").closest("li")!).queryByRole("button", { name: "Editar" })).toBeNull();
});

test("adds, edits and deletes vehicles", async () => {
  const onCreate = vi.fn(async () => null);
  const onUpdate = vi.fn(async () => null);
  const onDelete = vi.fn(async () => null);
  render(list({ onCreate, onUpdate, onDelete }));
  fireEvent.click(screen.getByRole("button", { name: "Adicionar Viatura" }));
  fireEvent.change(screen.getByRole("textbox", { name: "Nome" }), { target: { value: "Camião" } });
  fireEvent.change(screen.getByRole("textbox", { name: "Matrícula" }), { target: { value: "cc-11-dd" } });
  await act(async () => fireEvent.submit(screen.getByRole("textbox", { name: "Nome" }).closest("form")!));
  expect(onCreate).toHaveBeenCalledWith({ name: "Camião", plate: "CC-11-DD" });
  fireEvent.click(within(screen.getByText("Carrinha").closest("li")!).getByRole("button", { name: "Editar" }));
  await act(async () => fireEvent.submit(screen.getByRole("textbox", { name: "Nome" }).closest("form")!));
  expect(onUpdate).toHaveBeenCalledWith({ vehicleId: "v1", name: "Carrinha", plate: "AA-00-BB" });
  await act(async () =>
    fireEvent.click(within(screen.getByText("Antiga").closest("li")!).getByRole("button", { name: "Eliminar" })),
  );
  expect(onDelete).toHaveBeenCalledWith("v2");
  expect(screen.queryByText("Antiga")).toBeNull();
});

test("hideTitle: under a section heading that already says it, the card has no title of its own", async () => {
  await act(async () => render(list({ hideTitle: true })));
  expect(screen.queryByRole("heading", { name: "Viaturas" })).toBeNull();
});

test("a refused vehicle keeps its form open as typed", async () => {
  const onCreate = vi.fn(async () => ({ reason: "plate-taken" }) as { reason: string } | null);
  render(list({ onCreate }));
  fireEvent.click(screen.getByRole("button", { name: "Adicionar Viatura" }));
  fireEvent.change(screen.getByRole("textbox", { name: "Nome" }), { target: { value: "Camião" } });
  await act(async () => fireEvent.submit(screen.getByRole("textbox", { name: "Nome" }).closest("form")!));
  expect(onCreate).toHaveBeenCalled();
  expect((screen.getByRole("textbox", { name: "Nome" }) as HTMLInputElement).value).toBe("Camião");
});

test("a plate another vehicle has shows on the Plate field and as a notification; an edit's too", async () => {
  const onCreate = vi.fn(async () => ({ reason: "plate-taken" }) as { reason: string } | null);
  const onUpdate = vi.fn(async () => ({ reason: "plate-taken" }) as { reason: string } | null);
  render(list({ onCreate, onUpdate }));
  fireEvent.click(screen.getByRole("button", { name: "Adicionar Viatura" }));
  fireEvent.change(screen.getByRole("textbox", { name: "Nome" }), { target: { value: "Camião" } });
  fireEvent.change(screen.getByRole("textbox", { name: "Matrícula" }), { target: { value: "AA-00-BB" } });
  await act(async () => fireEvent.submit(screen.getByRole("textbox", { name: "Nome" }).closest("form")!));
  const plate = screen.getByRole("textbox", { name: "Matrícula" });
  expect(plate.getAttribute("aria-invalid")).toBe("true");
  expect(screen.getByRole("textbox", { name: "Nome" }).getAttribute("aria-invalid")).toBeNull();
  // On the field, and as a notification.
  expect(screen.getAllByText("Outra viatura tem essa matrícula.")).toHaveLength(2);
  fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
  fireEvent.click(screen.getAllByRole("button", { name: "Editar" })[0]!);
  // A form opened again starts unmarked.
  const edited = screen.getByRole("textbox", { name: "Matrícula" });
  expect(edited.getAttribute("aria-invalid")).toBeNull();
  await act(async () => fireEvent.submit(edited.closest("form")!));
  expect(screen.getByRole("textbox", { name: "Matrícula" }).getAttribute("aria-invalid")).toBe("true");
  // A refusal about no one field marks none.
  onUpdate.mockImplementation(async () => ({ reason: "vehicle-invalid" }));
  await act(async () => fireEvent.submit(screen.getByRole("textbox", { name: "Matrícula" }).closest("form")!));
  expect(screen.getByRole("textbox", { name: "Matrícula" }).getAttribute("aria-invalid")).toBeNull();
});
