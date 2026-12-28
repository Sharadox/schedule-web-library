import type { ScreenAnswer } from "@sharadox/interface-web-library/screen-action/type";
import type { ScheduleLocale } from "@sharadox/schedule-web-library/schedule-words/type";
import type { Vehicle } from "@sharadox/schedule-web-library/schedule/type";

export interface VehicleSectionProperties {
  locale: ScheduleLocale;
  /** The fleet (retired vehicles included, shown as such, when the application lists them). */
  vehicles: Promise<readonly Vehicle[]> | readonly Vehicle[];
  onCreate: (vehicle: { name: string; plate: string }) => Promise<ScreenAnswer>;
  onUpdate: (vehicle: { vehicleId: string; name: string; plate: string }) => Promise<ScreenAnswer>;
  onDelete: (vehicleId: string) => Promise<ScreenAnswer>;
  /** Draws the card without its own title, for a page whose section heading already says it. */
  hideTitle?: boolean;
}
