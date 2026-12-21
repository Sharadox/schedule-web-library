/** One event of a calendar file (`VEVENT`). */
export interface CalendarFileEvent {
  /** Unique and stable across revisions (`<id>@<domain>`): a calendar replaces the event with the same one. */
  uid: string;
  startsAt: Date;
  endsAt: Date;
  /** The title. */
  summary: string;
  description?: string;
  location?: string;
  url?: string;
  /** The revision: a higher one replaces a lower one (0 unless told). */
  sequence?: number;
  status?: "TENTATIVE" | "CONFIRMED" | "CANCELLED";
  /** Who sends it (needed by `REQUEST` and `CANCEL`). */
  organizer?: { name?: string; email: string };
}

/** A calendar file to write. */
export interface CalendarFile {
  events: readonly CalendarFileEvent[];
  /** `PUBLISH` (the default: just add it), `REQUEST` (an invitation) or `CANCEL`. */
  method?: "PUBLISH" | "REQUEST" | "CANCEL";
  /** Who made it (`PRODID`), `-//<Company>//<Product>//EN`. */
  productIdentifier: string;
  /** When it is written (`DTSTAMP`). */
  now: Date;
}
