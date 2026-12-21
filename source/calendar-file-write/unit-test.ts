import { expect, test } from "vitest";
import { writeCalendarFile } from "@sharadox/schedule-web-library/calendar-file-write";

const event = {
  uid: "0190f0b8-0000-7000-8000-000000000001@platform.example.com",
  startsAt: new Date("2027-03-29T08:00:00Z"),
  endsAt: new Date("2027-03-29T10:00:00.500Z"),
  summary: "Curtain Installation",
};

test("writes an RFC 5545 calendar with CRLF lines and UTC times", () => {
  const file = writeCalendarFile({
    events: [event],
    productIdentifier: "-//Example//Platform//EN",
    now: new Date("2027-03-01T12:34:56Z"),
  });
  expect(file).toBe(
    [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Example//Platform//EN",
      "CALSCALE:GREGORIAN",
      "METHOD:PUBLISH",
      "BEGIN:VEVENT",
      "UID:0190f0b8-0000-7000-8000-000000000001@platform.example.com",
      "DTSTAMP:20270301T123456Z",
      "DTSTART:20270329T080000Z",
      "DTEND:20270329T100000Z",
      "SEQUENCE:0",
      "SUMMARY:Curtain Installation",
      "END:VEVENT",
      "END:VCALENDAR",
      "",
    ].join("\r\n"),
  );
});

test("escapes text, folds long lines at 75 octets without splitting a character, and writes every field", () => {
  const file = writeCalendarFile({
    method: "CANCEL",
    productIdentifier: "-//Example//Platform//EN",
    now: new Date("2027-03-01T00:00:00Z"),
    events: [
      {
        ...event,
        summary: "Instalação; cortinas, sala\\quarto",
        description: `Linha um\nLinha dois\r\n${"ç".repeat(60)}`,
        location: "Rua A, 1, 8135-000 Almancil",
        url: "https://platform.example.com/en/appointment/1",
        sequence: 3,
        status: "CANCELLED",
        organizer: { name: "Example, Lda", email: "communications@web.example.com" },
      },
    ],
  });
  const lines = file.split("\r\n");
  expect(lines).toContain("SUMMARY:Instalação\\; cortinas\\, sala\\\\quarto");
  expect(lines).toContain("LOCATION:Rua A\\, 1\\, 8135-000 Almancil");
  expect(lines).toContain("URL:https://platform.example.com/en/appointment/1");
  expect(lines).toContain("SEQUENCE:3");
  expect(lines).toContain("STATUS:CANCELLED");
  expect(lines).toContain("METHOD:CANCEL");
  expect(lines).toContain('ORGANIZER;CN="Example, Lda":mailto:communications@web.example.com');
  for (const line of lines) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
  // Unfolding gives the description back.
  const unfolded = file.replaceAll("\r\n ", "");
  expect(unfolded).toContain(`DESCRIPTION:Linha um\\nLinha dois\\n${"ç".repeat(60)}\r\n`);
  const plain = writeCalendarFile({
    productIdentifier: "-//Example//Platform//EN",
    now: new Date("2027-03-01T00:00:00Z"),
    events: [{ ...event, organizer: { email: "a@example.com" } }],
  });
  expect(plain.split("\r\n")).toContain("ORGANIZER:mailto:a@example.com");
});
