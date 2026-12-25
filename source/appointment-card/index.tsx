"use client";
import { Suspense, use, useMemo, useState } from "react";
import { Button } from "@sharadox/interface-web-library/button";
import { Card } from "@sharadox/interface-web-library/card";
import { Dialog } from "@sharadox/interface-web-library/dialog";
import { SkeletonValue } from "@sharadox/interface-web-library/skeleton-value";
import { StatusBadge } from "@sharadox/interface-web-library/status-badge";
import { TextArea } from "@sharadox/interface-web-library/text-area";
import { useScreenAction } from "@sharadox/interface-web-library/screen-action";
import { APPOINTMENT_TONE } from "@sharadox/schedule-web-library/appointment-tone";
import { AppointmentTimeForm } from "@sharadox/schedule-web-library/appointment-time-form";
import { CANCEL_REASON_MAXIMUM_LENGTH } from "@sharadox/schedule-web-library/schedule";
import { explainScheduleRefusal, SCHEDULE_WORDS, say, stateWords } from "@sharadox/schedule-web-library/schedule-words";
import { SlotOfferForm } from "@sharadox/schedule-web-library/slot-offer-form";
import { formatTimeSpan } from "@sharadox/schedule-web-library/time-span-format";
import styles from "./index.module.scss";
import type { AppointmentCardProperties } from "@sharadox/schedule-web-library/appointment-card/type";
import type { Appointment, AppointmentState } from "@sharadox/schedule-web-library/schedule/type";

type Shown = Omit<AppointmentCardProperties, "appointment"> & { appointment: Appointment | undefined };
type Dialogs = "cancel" | "offer" | "time" | null;

/** The names of a list of ids, or "None". */
const named = (ids: readonly string[], names: Readonly<Record<string, string>> | undefined, none: string) =>
  ids.length === 0 ? none : ids.map((id) => names?.[id] ?? id).join(", ");

/** The card, with its values or (on their way) skeletons, and the actions its state allows. */
function CardView(properties: Shown) {
  const { locale, timeZone, appointment, title, address, names, durationMinutes, slotsOffered } = properties;
  const words = useMemo(
    () => ({
      done: say(SCHEDULE_WORDS.common.done, locale),
      failed: say(SCHEDULE_WORDS.common.failed, locale),
      explain: (refusal: { reason: string }) => explainScheduleRefusal(refusal, locale),
    }),
    [locale],
  );
  const run = useScreenAction(words);
  const [dialog, setDialog] = useState<Dialogs>(null);
  // A state shown at once while the server answers, for as long as the appointment is still in the state it left.
  const [moving, setMoving] = useState<{ from: AppointmentState; to: AppointmentState } | null>(null);
  const [suggested, setSuggested] = useState<Promise<readonly { startsAt: Date; endsAt: Date }[]>>(Promise.resolve([]));
  const state = appointment && moving?.from === appointment.state ? moving.to : appointment?.state;
  const pending = Boolean(appointment && moving?.from === appointment.state);
  const none = say(SCHEDULE_WORDS.common.none, locale);

  const move = async (to: AppointmentState, action: () => Promise<{ reason: string } | null>, done: string) => {
    setMoving({ from: appointment!.state, to });
    if (!(await run(action, done))) setMoving(null);
  };
  const open = state === "tentative" || state === "planned" || state === "confirmed";
  const buttons = appointment && open && (
    <div className={styles.actions}>
      {state === "planned" && properties.onConfirm && (
        <Button
          look="primary"
          disabled={pending}
          onClick={() => move("confirmed", properties.onConfirm!, say(SCHEDULE_WORDS.appointment.confirmed, locale))}
        >
          {say(SCHEDULE_WORDS.appointment.confirm, locale)}
        </Button>
      )}
      {state === "confirmed" && properties.onFinish && (
        <Button
          look="primary"
          disabled={pending}
          onClick={() => move("done", properties.onFinish!, say(SCHEDULE_WORDS.appointment.finished, locale))}
        >
          {say(SCHEDULE_WORDS.appointment.finish, locale)}
        </Button>
      )}
      {properties.onOfferSlots && (
        <Button
          look="secondary"
          disabled={pending}
          onClick={() => {
            setSuggested(properties.suggestSlots?.() ?? Promise.resolve([]));
            setDialog("offer");
          }}
        >
          {say(SCHEDULE_WORDS.appointment.offerSlots, locale)}
        </Button>
      )}
      {properties.onSetTime && (
        <Button look="secondary" disabled={pending} onClick={() => setDialog("time")}>
          {say(SCHEDULE_WORDS.appointment.setTime, locale)}
        </Button>
      )}
      {properties.onCancel && (
        <Button look="plain" disabled={pending} onClick={() => setDialog("cancel")}>
          {say(SCHEDULE_WORDS.appointment.cancelVisit, locale)}
        </Button>
      )}
    </div>
  );
  const close = () => setDialog(null);
  const minutes = appointment
    ? Math.round((appointment.endsAt.getTime() - appointment.startsAt.getTime()) / 60_000)
    : durationMinutes;

  return (
    <Card title={title} description={null}>
      <div className={styles.appointment} aria-busy={pending || appointment === undefined || undefined}>
        {appointment ? (
          <StatusBadge tone={APPOINTMENT_TONE[state!]}>{stateWords(state!, locale)}</StatusBadge>
        ) : (
          <SkeletonValue width="12ch" label={say(SCHEDULE_WORDS.common.loading, locale)} />
        )}
        <dl className={styles.details}>
          <div>
            <dt>{say(SCHEDULE_WORDS.appointment.when, locale)}</dt>
            <dd>{appointment ? formatTimeSpan(appointment, locale, timeZone) : <SkeletonValue width="26ch" />}</dd>
          </div>
          {address !== undefined && (
            <div>
              <dt>{say(SCHEDULE_WORDS.appointment.where, locale)}</dt>
              <dd>{address}</dd>
            </div>
          )}
          <div>
            <dt>{say(SCHEDULE_WORDS.appointment.teams, locale)}</dt>
            <dd>{appointment ? named(appointment.teamIds, names?.teams, none) : <SkeletonValue width="12ch" />}</dd>
          </div>
          <div>
            <dt>{say(SCHEDULE_WORDS.appointment.people, locale)}</dt>
            <dd>{appointment ? named(appointment.accountIds, names?.people, none) : <SkeletonValue width="12ch" />}</dd>
          </div>
          <div>
            <dt>{say(SCHEDULE_WORDS.appointment.vehicles, locale)}</dt>
            <dd>
              {appointment ? named(appointment.vehicleIds, names?.vehicles, none) : <SkeletonValue width="12ch" />}
            </dd>
          </div>
          {appointment && state === "tentative" && appointment.slots.length > 0 && (
            <div>
              <dt>{say(SCHEDULE_WORDS.appointment.slots, locale)}</dt>
              <dd>
                <ul className={styles.slots}>
                  {appointment.slots.map((slot) => (
                    <li key={slot.id}>{formatTimeSpan(slot, locale, timeZone)}</li>
                  ))}
                </ul>
              </dd>
            </div>
          )}
        </dl>
        {buttons}
      </div>
      <Dialog
        open={dialog === "cancel"}
        onClose={close}
        title={say(SCHEDULE_WORDS.appointment.cancelVisit, locale)}
        closeLabel={say(SCHEDULE_WORDS.common.close, locale)}
      >
        <form
          className={styles.form}
          onSubmit={async (event) => {
            event.preventDefault();
            const reason = String(new FormData(event.currentTarget).get("reason")).trim();
            close();
            await move(
              "canceled",
              () => properties.onCancel!(reason),
              say(SCHEDULE_WORDS.appointment.canceled, locale),
            );
          }}
        >
          <TextArea
            label={say(SCHEDULE_WORDS.appointment.reason, locale)}
            name="reason"
            rows={3}
            required
            maxLength={CANCEL_REASON_MAXIMUM_LENGTH}
          />
          <div className={styles.buttons}>
            <Button type="button" look="plain" onClick={close}>
              {say(SCHEDULE_WORDS.appointment.keep, locale)}
            </Button>
            <Button type="submit" look="danger">
              {say(SCHEDULE_WORDS.appointment.cancelVisit, locale)}
            </Button>
          </div>
        </form>
      </Dialog>
      <Dialog
        open={dialog === "offer"}
        onClose={close}
        title={say(SCHEDULE_WORDS.appointment.offerSlots, locale)}
        closeLabel={say(SCHEDULE_WORDS.common.close, locale)}
      >
        {dialog === "offer" && (
          <SlotOfferForm
            locale={locale}
            timeZone={timeZone}
            suggested={suggested}
            count={slotsOffered}
            durationMinutes={minutes}
            onOffer={properties.onOfferSlots!}
            onClose={close}
          />
        )}
      </Dialog>
      <Dialog
        open={dialog === "time"}
        onClose={close}
        title={say(SCHEDULE_WORDS.appointment.setTime, locale)}
        closeLabel={say(SCHEDULE_WORDS.common.close, locale)}
      >
        {dialog === "time" && (
          <AppointmentTimeForm
            locale={locale}
            timeZone={timeZone}
            startsAt={appointment?.startsAt}
            durationMinutes={minutes}
            onSave={properties.onSetTime!}
            onClose={close}
          />
        )}
      </Dialog>
    </Card>
  );
}

/** The card once the appointment is there. */
function LoadedCard({ appointment, ...properties }: AppointmentCardProperties) {
  return <CardView {...properties} appointment={appointment instanceof Promise ? use(appointment) : appointment} />;
}

/**
 * One appointment on a card: its state, time (the company's wall clock), address, teams, people, vehicles and, while
 * it waits for the client, the times offered; and the actions its state allows (Confirm, Mark Done, Offer Slots, Set
 * Time, Cancel Visit), each shown when its handler is given. A confirmation, a finish or a cancelation shows at once
 * with a loader, and goes back if the server refuses; every result shows a notification. While the appointment is on
 * its way, the card shows with skeletons and no actions.
 *
 * @example
 * <AppointmentCard locale="en" timeZone="Europe/Lisbon" appointment={read(id)} title="Curtain Installation" durationMinutes={120} slotsOffered={3} onConfirm={confirm} />
 */
export function AppointmentCard(properties: AppointmentCardProperties) {
  return (
    <Suspense fallback={<CardView {...properties} appointment={undefined} />}>
      <LoadedCard {...properties} />
    </Suspense>
  );
}
