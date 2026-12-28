"use client";
import { Suspense, use, useMemo, useState } from "react";
import { Button } from "@sharadox/interface-web-library/button";
import { Card } from "@sharadox/interface-web-library/card";
import { EmptyState } from "@sharadox/interface-web-library/empty-state";
import { SkeletonValue } from "@sharadox/interface-web-library/skeleton-value";
import { useOptimisticList } from "@sharadox/interface-web-library/optimistic-list";
import { useScreenAction } from "@sharadox/interface-web-library/screen-action";
import { explainScheduleRefusal, SCHEDULE_WORDS, say } from "@sharadox/schedule-web-library/schedule-words";
import styles from "./index.module.scss";
import type { ScreenAnswer } from "@sharadox/interface-web-library/screen-action/type";
import type { ResourceListProperties } from "@sharadox/schedule-web-library/resource-list/type";

type Shown<Item> = Omit<ResourceListProperties<Item>, "items"> & { items: readonly Item[] | undefined };

/** The card: Add first (a row of its own, before the list), then each item with Edit and Delete, or a skeleton while they are on their way. */
function ListView<Item>(properties: Shown<Item>) {
  const {
    locale,
    title,
    description,
    addLabel,
    emptyTitle,
    emptyText,
    items,
    identify,
    describe,
    fields,
    readItem,
    onSave,
    onDelete,
    refusalField = () => null,
  } = properties;
  const words = useMemo(
    () => ({
      done: say(SCHEDULE_WORDS.common.saved, locale),
      failed: say(SCHEDULE_WORDS.common.failed, locale),
      explain: (refusal: { reason: string }) => explainScheduleRefusal(refusal, locale),
    }),
    [locale],
  );
  const run = useScreenAction(words);
  const list = useOptimisticList(items ?? [], identify);
  // The form open: "" to add, an item's id to edit it, null for none.
  const [editing, setEditing] = useState<string | null>(null);
  // The server answering Save: the form stays open, waiting, and closes only once it is done.
  const [saving, setSaving] = useState(false);
  // The server's refusal of the last Save: on the field it is about (and in a notification), everything typed kept.
  const [refusal, setRefusal] = useState<ScreenAnswer>(null);
  const refused = refusal && refusalField(refusal.reason);
  const errorOn = (name: string) => (refused === name ? explainScheduleRefusal(refusal!, locale) : null);
  const open = (id: string | null) => {
    setRefusal(null);
    setEditing(id);
  };
  const editable = properties.editable ?? (() => true);

  const form = (item: Item | undefined) => (
    <form
      className={styles.form}
      onSubmit={async (event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const shown = readItem(data, item);
        let answer = null as ScreenAnswer;
        const save = () =>
          run(
            async () => (answer = await onSave(data, item)),
            say(item ? SCHEDULE_WORDS.common.saved : SCHEDULE_WORDS.common.added, locale),
          );
        setRefusal(null);
        setSaving(true);
        const done = item ? await save() : await list.add(shown, save);
        setSaving(false);
        setRefusal(answer);
        // Done, the form closes; refused, it stays as typed (the notification says why).
        setEditing((open) => (done ? null : open));
      }}
    >
      {fields(item, errorOn)}
      <div className={styles.buttons}>
        <Button type="button" look="plain" onClick={() => open(null)}>
          {say(SCHEDULE_WORDS.common.cancel, locale)}
        </Button>
        <Button type="submit" look="primary" pending={saving} pendingLabel={say(SCHEDULE_WORDS.common.saving, locale)}>
          {say(SCHEDULE_WORDS.common.save, locale)}
        </Button>
      </div>
    </form>
  );

  const add = (properties.addable ?? true) && (
    <Button look="secondary" icon="plus" disabled={items === undefined || editing !== null} onClick={() => open("")}>
      {addLabel}
    </Button>
  );
  return (
    <Card title={title} description={description}>
      {add && <div className={styles.tools}>{add}</div>}
      {editing === "" && form(undefined)}
      {items === undefined ? (
        <SkeletonValue width="24ch" label={say(SCHEDULE_WORDS.common.loading, locale)} />
      ) : list.items.length === 0 ? (
        <EmptyState compact title={emptyTitle} description={emptyText} />
      ) : (
        <ul className={styles.list}>
          {list.items.map(({ item, pending }) => {
            const id = identify(item);
            if (editing === id) return <li key={id}>{form(item)}</li>;
            return (
              <li
                key={id}
                className={pending ? `${styles.item} ${styles.pending}` : styles.item}
                aria-busy={pending || undefined}
              >
                <div className={styles.text}>{describe(item)}</div>
                <div className={styles.buttons}>
                  {editable(item) && (
                    <Button look="plain" icon="pencil" disabled={pending || editing !== null} onClick={() => open(id)}>
                      {say(SCHEDULE_WORDS.common.edit, locale)}
                    </Button>
                  )}
                  {onDelete && (
                    <Button
                      look="plain"
                      icon="trash"
                      disabled={pending}
                      onClick={() =>
                        list.remove(id, () => run(() => onDelete(item), say(SCHEDULE_WORDS.common.deleted, locale)))
                      }
                    >
                      {say(SCHEDULE_WORDS.common.delete, locale)}
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

/** The list once its items are there. */
function LoadedList<Item>({ items, ...properties }: ResourceListProperties<Item>) {
  return <ListView {...properties} items={items instanceof Promise ? use(items) : items} />;
}

/**
 * A card listing things of the schedule (teams, vehicles, absences): Add first, which opens the form; each item with
 * Edit (the form in its place, Save and Cancel) and Delete. An added item shows at once and a deleted one goes at
 * once, with a loader until the server answers, taken back if refused, with a notification either way; a refusal also
 * shows on the field it is about (`refusalField`), the form kept as typed. While the items are on their way, the card
 * shows with a skeleton and Add disabled.
 *
 * @example
 * <ResourceList locale="en" title="Vehicles" description="The vans used for visits." addLabel="Add Vehicle" items={vehicles} identify={(vehicle) => vehicle.id} … />
 */
export function ResourceList<Item>(properties: ResourceListProperties<Item>) {
  return (
    <Suspense fallback={<ListView {...properties} items={undefined} />}>
      <LoadedList {...properties} />
    </Suspense>
  );
}
