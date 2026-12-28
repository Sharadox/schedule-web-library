"use client";
import { Suspense, use, useState } from "react";
import { Calendar } from "@sharadox/interface-web-library/calendar";
import { Select } from "@sharadox/interface-web-library/select";
import { APPOINTMENT_TONE } from "@sharadox/schedule-web-library/appointment-tone";
import { calendarWords, SCHEDULE_WORDS, say } from "@sharadox/schedule-web-library/schedule-words";
import { INTL_LOCALE } from "@sharadox/schedule-web-library/time-span-format";
import styles from "./index.module.scss";
import type { CalendarEvent } from "@sharadox/interface-web-library/calendar/type";
import type { AppointmentCalendarProperties } from "@sharadox/schedule-web-library/appointment-calendar/type";
import type { Appointment } from "@sharadox/schedule-web-library/schedule/type";

type Shown = Omit<AppointmentCalendarProperties, "appointments"> & { appointments: readonly Appointment[] | undefined };

/** Whether an appointment is in the filter's choice (`<kind>:<id>`, or "" for everything). */
function chosen(appointment: Appointment, filter: string, teams: AppointmentCalendarProperties["teams"]): boolean {
  if (filter === "") return true;
  const [kind, id] = filter.split(":") as [string, string];
  if (kind === "team") return appointment.teamIds.includes(id);
  if (kind === "vehicle") return appointment.vehicleIds.includes(id);
  return (
    appointment.accountIds.includes(id) ||
    appointment.teamIds.some((teamId) => teams?.find((team) => team.id === teamId)?.memberIds?.includes(id))
  );
}

/** The filter and the calendar, with the appointments or (on their way) none. */
function CalendarView({
  locale,
  timeZone,
  appointments,
  titleOf,
  hrefOf,
  onSelect,
  teams,
  people,
  vehicles,
  showCanceled = false,
  ...calendar
}: Shown) {
  const [filter, setFilter] = useState("");
  const options = [
    { value: "", label: say(SCHEDULE_WORDS.common.all, locale) },
    ...(teams ?? []).map(({ id, label }) => ({
      value: `team:${id}`,
      label: `${say(SCHEDULE_WORDS.appointment.teams, locale)} · ${label}`,
    })),
    ...(people ?? []).map(({ id, label }) => ({
      value: `person:${id}`,
      label: `${say(SCHEDULE_WORDS.appointment.people, locale)} · ${label}`,
    })),
    ...(vehicles ?? []).map(({ id, label }) => ({
      value: `vehicle:${id}`,
      label: `${say(SCHEDULE_WORDS.appointment.vehicles, locale)} · ${label}`,
    })),
  ];
  const events: CalendarEvent[] = (appointments ?? [])
    .filter((appointment) => (showCanceled || appointment.state !== "canceled") && chosen(appointment, filter, teams))
    .map((appointment) => ({
      id: appointment.id,
      title: titleOf(appointment),
      start: appointment.startsAt,
      end: appointment.endsAt,
      tone: APPOINTMENT_TONE[appointment.state],
      ...(hrefOf ? { href: hrefOf(appointment) } : {}),
    }));
  return (
    <div className={styles.calendar} aria-busy={appointments === undefined || undefined}>
      {options.length > 1 && (
        <div className={styles.filter}>
          <Select
            label={say(SCHEDULE_WORDS.appointment.filter, locale)}
            options={options}
            value={filter}
            onChange={setFilter}
          />
        </div>
      )}
      <Calendar
        {...calendar}
        events={events}
        words={calendarWords(locale)}
        locale={INTL_LOCALE[locale]}
        timeZone={timeZone}
        onSelect={onSelect ? (event) => onSelect(event.id) : undefined}
      />
    </div>
  );
}

/** The calendar once the appointments are there. */
function LoadedCalendar({ appointments, ...properties }: AppointmentCalendarProperties) {
  return (
    <CalendarView {...properties} appointments={appointments instanceof Promise ? use(appointments) : appointments} />
  );
}

/**
 * The schedule's calendar (day, week, month) of collections, deliveries and installations, on the company's wall
 * clock, each colored by its state, with a filter to show one team's, person's (named, or in a booked team) or
 * vehicle's visits. Canceled visits are hidden unless `showCanceled`. While the appointments are on their way, the
 * calendar shows empty.
 *
 * @example
 * <AppointmentCalendar locale="en" timeZone="Europe/Lisbon" appointments={week} titleOf={(visit) => titles[visit.id]} hrefOf={(visit) => `/en/schedule/${visit.id}`} teams={teams} />
 */
export function AppointmentCalendar(properties: AppointmentCalendarProperties) {
  return (
    <Suspense fallback={<CalendarView {...properties} appointments={undefined} />}>
      <LoadedCalendar {...properties} />
    </Suspense>
  );
}
