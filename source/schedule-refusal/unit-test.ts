import { expect, test } from "vitest";
import { isScheduleRefusal, ScheduleRefusal } from "@sharadox/schedule-web-library/schedule-refusal";

test("a refusal carries its reason and, for a conflict, what is in the way", () => {
  const plain = new ScheduleRefusal("team-missing");
  expect([plain.name, plain.message, plain.reason, plain.conflicts]).toEqual([
    "ScheduleRefusal",
    "team-missing",
    "team-missing",
    [],
  ]);
  const conflict = new ScheduleRefusal("appointment-conflict", [{ kind: "working-hours" }]);
  expect(conflict.conflicts).toEqual([{ kind: "working-hours" }]);
  expect(isScheduleRefusal(conflict)).toBe(true);
  expect(isScheduleRefusal(new Error("team-missing"))).toBe(false);
});
