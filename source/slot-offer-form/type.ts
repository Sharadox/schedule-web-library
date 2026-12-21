import type { ScreenAnswer } from "@sharadox/interface-web-library/screen-action/type";
import type { ScheduleLocale } from "@sharadox/schedule-web-library/schedule-words/type";
import type { TimeSpan } from "@sharadox/schedule-web-library/schedule/type";

export interface SlotOfferFormProperties {
  locale: ScheduleLocale;
  /** The company's time zone: the fields show its wall clock. */
  timeZone: string;
  /** The free slots suggested (`suggestSlots`), filling the fields; on their way, the fields wait. */
  suggested: Promise<readonly TimeSpan[]> | readonly TimeSpan[];
  /** How many times to offer (the configuration's `slotsOffered`). */
  count: number;
  /** How long each lasts at first (the configuration's `slotMinutes`). */
  durationMinutes: number;
  minuteStep?: number;
  /** Offers the times filled in, earliest first. */
  onOffer: (slots: TimeSpan[], outsideWorkingHours: boolean) => Promise<ScreenAnswer>;
  /** Cancel pressed, or the slots offered. */
  onClose: () => void;
}
