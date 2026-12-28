import type { ScreenAnswer } from "@sharadox/interface-web-library/screen-action/type";
import type { CalendarResource } from "@sharadox/schedule-web-library/appointment-calendar/type";
import type { ScheduleLocale } from "@sharadox/schedule-web-library/schedule-words/type";
import type { Team } from "@sharadox/schedule-web-library/schedule/type";

export interface TeamSectionProperties {
  locale: ScheduleLocale;
  teams: Promise<readonly Team[]> | readonly Team[];
  /** The staff who may be members, with their names. */
  people: readonly CalendarResource[];
  /** A team's name from its identifier (the configuration's words); the identifier itself unless given. */
  teamLabel?: (identifier: string) => string;
  /** Adds a team; without it there is no Add Team. */
  onCreate?: (team: { identifier: string; memberIds: string[] }) => Promise<ScreenAnswer>;
  /** Changes a team; without it there is no Edit. */
  onUpdate?: (team: { teamId: string; identifier: string; memberIds: string[] }) => Promise<ScreenAnswer>;
  /** Deletes a team; without it there is no Delete. */
  onDelete?: (teamId: string) => Promise<ScreenAnswer>;
  /** Draws the card without its own title, for a page whose section heading already says it. */
  hideTitle?: boolean;
}
