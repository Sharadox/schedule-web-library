import type { CalendarFile } from "@sharadox/schedule-web-library/calendar-file-write/type";

/** An instant in UTC, as a calendar writes it (`20270329T080000Z`). */
const stamp = (instant: Date) =>
  instant
    .toISOString()
    .replace(/\.\d{3}/, "")
    .replace(/[-:]/g, "");

/** A text value: backslashes, semicolons, commas and line breaks escaped. */
const text = (value: string) =>
  value.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

/** A content line folded at 75 octets (a break and a space before each continuation), never inside a character. */
function fold(line: string): string {
  const encoder = new TextEncoder();
  const parts: string[] = [];
  let current = "";
  let size = 0;
  for (const character of line) {
    const length = encoder.encode(character).length;
    const limit = parts.length === 0 ? 75 : 74;
    if (size + length > limit) {
      parts.push(current);
      current = "";
      size = 0;
    }
    current += character;
    size += length;
  }
  parts.push(current);
  return parts.join("\r\n ");
}

/**
 * A calendar file (`.ics`, RFC 5545) of events, to attach to a confirmation email (`text/calendar; method=PUBLISH`)
 * or serve: CRLF lines folded at 75 octets, text escaped, times in UTC so every calendar places them right whatever
 * its time zone.
 *
 * @example
 * const ics = writeCalendarFile({ events: [appointmentCalendarEvent(appointment, words)], productIdentifier: "-//Luis Pires Decor//Platform//EN", now: new Date() });
 */
export function writeCalendarFile({ events, method = "PUBLISH", productIdentifier, now }: CalendarFile): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    `PRODID:${productIdentifier}`,
    "CALSCALE:GREGORIAN",
    `METHOD:${method}`,
  ];
  for (const event of events) {
    lines.push(
      "BEGIN:VEVENT",
      `UID:${event.uid}`,
      `DTSTAMP:${stamp(now)}`,
      `DTSTART:${stamp(event.startsAt)}`,
      `DTEND:${stamp(event.endsAt)}`,
      `SEQUENCE:${event.sequence ?? 0}`,
      `SUMMARY:${text(event.summary)}`,
    );
    if (event.description !== undefined) lines.push(`DESCRIPTION:${text(event.description)}`);
    if (event.location !== undefined) lines.push(`LOCATION:${text(event.location)}`);
    if (event.url !== undefined) lines.push(`URL:${event.url}`);
    if (event.status !== undefined) lines.push(`STATUS:${event.status}`);
    if (event.organizer) {
      const name = event.organizer.name === undefined ? "" : `;CN="${event.organizer.name.replace(/"/g, "'")}"`;
      lines.push(`ORGANIZER${name}:mailto:${event.organizer.email}`);
    }
    lines.push("END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return `${lines.map(fold).join("\r\n")}\r\n`;
}
