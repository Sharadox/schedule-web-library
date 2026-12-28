import { expect, test } from "vitest";
import {
  calendarWords,
  dateFieldWords,
  dateRangeWords,
  explainScheduleRefusal,
  SCHEDULE_WORDS,
  say,
  stateWords,
} from "@sharadox/schedule-web-library/schedule-words";
import { APPOINTMENT_STATES } from "@sharadox/schedule-web-library/schedule";

test("every word is in both languages", () => {
  for (const group of Object.values(SCHEDULE_WORDS)) {
    for (const text of Object.values(group)) {
      expect(text.en.length).toBeGreaterThan(0);
      expect(text.pt.length).toBeGreaterThan(0);
    }
  }
  expect(say(SCHEDULE_WORDS.appointment.offerSlots, "pt")).toBe("Propor Horas");
  expect(APPOINTMENT_STATES.map((state) => stateWords(state, "en"))).toEqual([
    "Waiting for a Choice",
    "To Confirm",
    "Confirmed",
    "Done",
    "Canceled",
  ]);
});

test("explains a refusal with its conflicts, and anything else generically", () => {
  expect(
    explainScheduleRefusal(
      {
        reason: "appointment-conflict",
        conflicts: [{ kind: "vehicle" }, { kind: "vehicle" }, { kind: "absence" }, { kind: "other" }],
      },
      "en",
    ),
  ).toBe("That time doesn't work. The vehicle is booked then. Someone is away that day.");
  expect(explainScheduleRefusal({ reason: "time-past" }, "pt")).toBe("Essa hora já passou.");
  expect(explainScheduleRefusal({ reason: "rate-limited" }, "en")).toBe("That didn't work. Please try again.");
  // A refusal the application already put in words (its own, explained) is shown as it is.
  expect(explainScheduleRefusal({ reason: "This job has no address yet." }, "en")).toBe("This job has no address yet.");
});

test("gives the interface pieces their words", () => {
  expect(calendarWords("en").more(2)).toBe("2 More");
  expect(calendarWords("pt").more(2)).toBe("Mais 2");
  expect(calendarWords("pt").week).toBe("Semana");
  expect(calendarWords("en").today).toBe("Today");
  expect(dateFieldWords("pt").chooseDate).toBe("Escolher uma Data");
  expect(dateFieldWords("en").nextMonth).toBe("Next Month");
  expect(dateRangeWords("en")).toMatchObject({ chooseDates: "Choose Dates", start: "Start", end: "End" });
  expect(dateRangeWords("pt").end).toBe("Fim");
});
