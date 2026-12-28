"use client";
import { Suspense, use, useMemo, useState } from "react";
import { Button } from "@sharadox/interface-web-library/button";
import { Checkbox } from "@sharadox/interface-web-library/checkbox";
import { DateTimeField } from "@sharadox/interface-web-library/date-time-field";
import { useScreenAction } from "@sharadox/interface-web-library/screen-action";
import { DurationSelect } from "@sharadox/schedule-web-library/duration-select";
import { fromLocalMoment, toLocalMoment } from "@sharadox/schedule-web-library/local-moment";
import {
  dateFieldWords,
  explainScheduleRefusal,
  SCHEDULE_WORDS,
  say,
} from "@sharadox/schedule-web-library/schedule-words";
import { INTL_LOCALE } from "@sharadox/schedule-web-library/time-span-format";
import styles from "./index.module.scss";
import type { SlotOfferFormProperties } from "@sharadox/schedule-web-library/slot-offer-form/type";
import type { TimeSpan } from "@sharadox/schedule-web-library/schedule/type";

type Shown = Omit<SlotOfferFormProperties, "suggested"> & { suggested: readonly TimeSpan[] | undefined };

/** The fields, filled with the suggestions once they are there (disabled until then). */
function OfferView({ locale, timeZone, suggested, count, durationMinutes, minuteStep, onOffer, onClose }: Shown) {
  const words = useMemo(
    () => ({
      done: say(SCHEDULE_WORDS.appointment.offered, locale),
      failed: say(SCHEDULE_WORDS.common.failed, locale),
      explain: (refusal: { reason: string }) => explainScheduleRefusal(refusal, locale),
    }),
    [locale],
  );
  const run = useScreenAction(words);
  const [moments, setMoments] = useState(() =>
    Array.from({ length: count }, (_, index) =>
      suggested?.[index] ? toLocalMoment(suggested[index].startsAt, timeZone) : "",
    ),
  );
  const [minutes, setMinutes] = useState(String(durationMinutes));
  const [outside, setOutside] = useState(false);
  const [pending, setPending] = useState(false);
  const waiting = suggested === undefined || pending;
  const starts = moments
    .map((moment) => fromLocalMoment(moment, timeZone))
    .filter((start): start is Date => start !== null);
  return (
    <form
      className={styles.form}
      aria-busy={suggested === undefined || undefined}
      onSubmit={async (event) => {
        event.preventDefault();
        setPending(true);
        const slots = starts
          .sort((first, second) => first.getTime() - second.getTime())
          .map((startsAt) => ({ startsAt, endsAt: new Date(startsAt.getTime() + Number(minutes) * 60_000) }));
        const offered = await run(() => onOffer(slots, outside));
        setPending(false);
        if (offered) onClose();
      }}
    >
      {moments.map((moment, index) => (
        <DateTimeField
          key={index}
          label={`${say(SCHEDULE_WORDS.appointment.slot, locale)} ${index + 1}`}
          timeLabel={say(SCHEDULE_WORDS.appointment.time, locale)}
          words={dateFieldWords(locale)}
          locale={INTL_LOCALE[locale]}
          value={moment}
          onChange={(value) =>
            setMoments((current) => current.map((old, position) => (position === index ? value : old)))
          }
          minuteStep={minuteStep}
          disabled={waiting}
        />
      ))}
      <DurationSelect
        label={say(SCHEDULE_WORDS.appointment.duration, locale)}
        value={minutes}
        onChange={setMinutes}
        minutes={durationMinutes}
        disabled={waiting}
      />
      <Checkbox
        label={say(SCHEDULE_WORDS.appointment.outsideHours, locale)}
        checked={outside}
        onChange={(event) => setOutside(event.currentTarget.checked)}
        disabled={waiting}
      />
      <div className={styles.buttons}>
        <Button type="button" look="plain" onClick={onClose} disabled={pending}>
          {say(SCHEDULE_WORDS.common.cancel, locale)}
        </Button>
        <Button
          type="submit"
          look="primary"
          disabled={suggested === undefined || starts.length === 0}
          pending={pending}
        >
          {say(SCHEDULE_WORDS.appointment.offer, locale)}
        </Button>
      </div>
    </form>
  );
}

/** The form once the suggestions are there. */
function LoadedOffer({ suggested, ...properties }: SlotOfferFormProperties) {
  const list = suggested instanceof Promise ? use(suggested) : suggested;
  return <OfferView {...properties} suggested={list} />;
}

/**
 * "Offer Slots": one field per time to offer, filled with the free slots suggested (the company's wall clock), how
 * long each lasts, and whether they may fall outside working hours; Offer and Cancel. While the suggestions are on
 * their way, the fields show disabled.
 *
 * @example
 * <SlotOfferForm locale="en" timeZone="Europe/Lisbon" suggested={suggest()} count={3} durationMinutes={120} onOffer={offer} onClose={close} />
 */
export function SlotOfferForm(properties: SlotOfferFormProperties) {
  return (
    <Suspense fallback={<OfferView {...properties} suggested={undefined} />}>
      <LoadedOffer {...properties} />
    </Suspense>
  );
}
