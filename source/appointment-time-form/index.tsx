"use client";
import { useMemo, useState } from "react";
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
import type { AppointmentTimeFormProperties } from "@sharadox/schedule-web-library/appointment-time-form/type";

/**
 * "Set Time": the start on the company's wall clock, how long it lasts, and whether it may fall outside working
 * hours; Save and Cancel. Save waits for both a day and a time, shows its spinner while the server answers, and says
 * how it went.
 *
 * @example
 * <AppointmentTimeForm locale="en" timeZone="Europe/Lisbon" durationMinutes={120} onSave={setTime} onClose={close} />
 */
export function AppointmentTimeForm({
  locale,
  timeZone,
  startsAt,
  durationMinutes,
  minuteStep,
  onSave,
  onClose,
}: AppointmentTimeFormProperties) {
  const words = useMemo(
    () => ({
      done: say(SCHEDULE_WORDS.common.saved, locale),
      failed: say(SCHEDULE_WORDS.common.failed, locale),
      explain: (refusal: { reason: string }) => explainScheduleRefusal(refusal, locale),
    }),
    [locale],
  );
  const run = useScreenAction(words);
  const [moment, setMoment] = useState(startsAt ? toLocalMoment(startsAt, timeZone) : "");
  const [minutes, setMinutes] = useState(String(durationMinutes));
  const [outside, setOutside] = useState(false);
  const [pending, setPending] = useState(false);
  const start = fromLocalMoment(moment, timeZone);
  return (
    <form
      className={styles.form}
      onSubmit={async (event) => {
        event.preventDefault();
        setPending(true);
        const span = { startsAt: start!, endsAt: new Date(start!.getTime() + Number(minutes) * 60_000) };
        const saved = await run(() => onSave(span, outside));
        setPending(false);
        if (saved) onClose();
      }}
    >
      <DateTimeField
        label={say(SCHEDULE_WORDS.appointment.start, locale)}
        timeLabel={say(SCHEDULE_WORDS.appointment.time, locale)}
        words={dateFieldWords(locale)}
        locale={INTL_LOCALE[locale]}
        value={moment}
        onChange={setMoment}
        minuteStep={minuteStep}
        disabled={pending}
      />
      <DurationSelect
        label={say(SCHEDULE_WORDS.appointment.duration, locale)}
        value={minutes}
        onChange={setMinutes}
        minutes={durationMinutes}
        disabled={pending}
      />
      <Checkbox
        label={say(SCHEDULE_WORDS.appointment.outsideHours, locale)}
        checked={outside}
        onChange={(event) => setOutside(event.currentTarget.checked)}
        disabled={pending}
      />
      <div className={styles.buttons}>
        <Button type="button" look="plain" onClick={onClose} disabled={pending}>
          {say(SCHEDULE_WORDS.common.cancel, locale)}
        </Button>
        <Button type="submit" look="primary" disabled={!start} pending={pending}>
          {say(SCHEDULE_WORDS.common.save, locale)}
        </Button>
      </div>
    </form>
  );
}
