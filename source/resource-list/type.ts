import type { ReactNode } from "react";
import type { ScreenAnswer } from "@sharadox/interface-web-library/screen-action/type";
import type { ScheduleLocale } from "@sharadox/schedule-web-library/schedule-words/type";

export interface ResourceListProperties<Item> {
  locale: ScheduleLocale;
  /** The card's title ("Teams"); none under a section heading that already says it. */
  title: string | undefined;
  /** The Add button ("Add Team"). */
  addLabel: string;
  /** What shows while there are none. */
  emptyTitle: string;
  emptyText: string;
  /** The items, or their promise. */
  items: Promise<readonly Item[]> | readonly Item[];
  /** An item's id (a new one's until the page reads it again). */
  identify: (item: Item) => string;
  /** An item's row: its words. */
  describe: (item: Item) => ReactNode;
  /** The form's fields, empty to add or filled to edit `item`. */
  fields: (item: Item | undefined) => ReactNode;
  /** The item a submitted form shows at once (`item` when editing). */
  readItem: (form: FormData, item: Item | undefined) => Item;
  /** Saves the form: adds (no `item`) or changes `item`. */
  onSave: (form: FormData, item: Item | undefined) => Promise<ScreenAnswer>;
  /** Deletes an item; without it there is no Delete. */
  onDelete?: (item: Item) => Promise<ScreenAnswer>;
  /** Whether Add shows (true unless told). */
  addable?: boolean;
  /** Whether an item can be edited (every one unless told). */
  editable?: (item: Item) => boolean;
}
