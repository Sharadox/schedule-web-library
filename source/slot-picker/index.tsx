"use client";
import { Suspense, use, useMemo, useState } from "react";
import { Button } from "@sharadox/interface-web-library/button";
import { Card } from "@sharadox/interface-web-library/card";
import { EmptyState } from "@sharadox/interface-web-library/empty-state";
import { SkeletonValue } from "@sharadox/interface-web-library/skeleton-value";
import { StatusBadge } from "@sharadox/interface-web-library/status-badge";
import { useScreenAction } from "@sharadox/interface-web-library/screen-action";
import { APPOINTMENT_TONE } from "@sharadox/schedule-web-library/appointment-tone";
import { explainScheduleRefusal, SCHEDULE_WORDS, say, stateWords } from "@sharadox/schedule-web-library/schedule-words";
import { formatTimeSpan } from "@sharadox/schedule-web-library/time-span-format";
import styles from "./index.module.scss";
import type { SlotPickerProperties } from "@sharadox/schedule-web-library/slot-picker/type";
import type { Appointment } from "@sharadox/schedule-web-library/schedule/type";

type Shown = Omit<SlotPickerProperties, "appointment"> & { appointment: Appointment | undefined };

/** The times as buttons (pressed: chosen), then Confirm This Time; or the visit's state once there is no choice. */
function PickerView({ locale, timeZone, appointment, title, onChoose }: Shown) {
  const words = useMemo(
    () => ({
      done: say(SCHEDULE_WORDS.appointment.chosen, locale),
      failed: say(SCHEDULE_WORDS.common.failed, locale),
      explain: (refusal: { reason: string }) => explainScheduleRefusal(refusal, locale),
    }),
    [locale],
  );
  const run = useScreenAction(words);
  const [chosen, setChosen] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  if (appointment && (appointment.state !== "tentative" || confirmed)) {
    const state = confirmed ? "confirmed" : appointment.state;
    const slot = appointment.slots.find(({ id }) => id === chosen);
    return (
      <Card title={title} description={null}>
        <div className={styles.picker}>
          <StatusBadge tone={APPOINTMENT_TONE[state]}>{stateWords(state, locale)}</StatusBadge>
          <p>{formatTimeSpan(slot ?? appointment, locale, timeZone)}</p>
        </div>
      </Card>
    );
  }
  return (
    <Card
      title={say(SCHEDULE_WORDS.appointment.chooseTime, locale)}
      description={say(SCHEDULE_WORDS.appointment.chooseText, locale)}
    >
      <div className={styles.picker} aria-busy={appointment === undefined || pending || undefined}>
        {appointment === undefined ? (
          <SkeletonValue width="26ch" label={say(SCHEDULE_WORDS.common.loading, locale)} />
        ) : appointment.slots.length === 0 ? (
          <EmptyState
            compact
            title={say(SCHEDULE_WORDS.appointment.noSlots, locale)}
            description={say(SCHEDULE_WORDS.appointment.noSlotsText, locale)}
          />
        ) : (
          <div className={styles.slots} role="group" aria-label={say(SCHEDULE_WORDS.appointment.slots, locale)}>
            {appointment.slots.map((slot) => (
              <Button
                key={slot.id}
                type="button"
                look={chosen === slot.id ? "primary" : "secondary"}
                aria-pressed={chosen === slot.id}
                disabled={pending}
                onClick={() => setChosen(slot.id)}
              >
                <span className={styles.time}>
                  {formatTimeSpan(slot, locale, timeZone)
                    .split(/(?<=, )/)
                    .map((part, index) => (
                      <span key={index} data-slot-part="">
                        {part}
                      </span>
                    ))}
                </span>
              </Button>
            ))}
          </div>
        )}
        <Button
          look="primary"
          disabled={appointment === undefined || chosen === null}
          pending={pending}
          onClick={async () => {
            setPending(true);
            setConfirmed(true);
            const done = await run(() => onChoose(chosen!));
            setPending(false);
            if (!done) setConfirmed(false);
          }}
        >
          {say(SCHEDULE_WORDS.appointment.choose, locale)}
        </Button>
      </div>
    </Card>
  );
}

/** The picker once the appointment is there. */
function LoadedPicker({ appointment, ...properties }: SlotPickerProperties) {
  return <PickerView {...properties} appointment={appointment instanceof Promise ? use(appointment) : appointment} />;
}

/**
 * The client's page for a visit (`/<locale>/appointment/<id>`): the times offered as buttons on the company's wall
 * clock, one chosen at a time, then Confirm This Time; the confirmation shows at once (going back if refused, with
 * the reason, such as the time having been taken). A visit not waiting for a choice shows its state and time.
 *
 * @example
 * <SlotPicker locale="pt" timeZone="Europe/Lisbon" appointment={read(id)} title="Instalação de Cortinados" onChoose={choose} />
 */
export function SlotPicker(properties: SlotPickerProperties) {
  return (
    <Suspense fallback={<PickerView {...properties} appointment={undefined} />}>
      <LoadedPicker {...properties} />
    </Suspense>
  );
}
