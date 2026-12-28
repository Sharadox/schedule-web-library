"use client";
import { DateRange } from "@sharadox/interface-web-library/date-range";
import { Select } from "@sharadox/interface-web-library/select";
import { ResourceList } from "@sharadox/schedule-web-library/resource-list";
import { dateRangeWords, SCHEDULE_WORDS, say } from "@sharadox/schedule-web-library/schedule-words";
import { INTL_LOCALE } from "@sharadox/schedule-web-library/time-span-format";
import type { AbsenceSectionProperties } from "@sharadox/schedule-web-library/absence-section/type";
import type { Absence } from "@sharadox/schedule-web-library/schedule/type";

/** The absence a form describes. */
const readAbsence = (form: FormData, absence: Absence | undefined): Absence => ({
  id: absence?.id ?? "",
  accountId: absence?.accountId ?? String(form.get("person")),
  startsOn: String(form.get("days-start")),
  endsOn: String(form.get("days-end")),
});

/**
 * The Absences section (holidays and leave): each absence's person and days, Add Absence first (the person and a
 * range of days), then Edit (the days) and Delete.
 *
 * @example
 * <AbsenceSection locale="en" absences={absences} people={staff} onCreate={create} onUpdate={update} onDelete={remove} />
 */
export function AbsenceSection({
  locale,
  absences,
  people,
  today,
  onCreate,
  onUpdate,
  onDelete,
  hideTitle,
}: AbsenceSectionProperties) {
  const name = (id: string) => people.find((person) => person.id === id)?.label ?? id;
  const days = new Intl.DateTimeFormat(INTL_LOCALE[locale], {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
  const day = (iso: string) => days.format(new Date(`${iso}T00:00:00Z`));
  return (
    <ResourceList<Absence>
      locale={locale}
      title={hideTitle ? undefined : say(SCHEDULE_WORDS.absence.absences, locale)}
      description={hideTitle ? undefined : say(SCHEDULE_WORDS.absence.absencesText, locale)}
      addLabel={say(SCHEDULE_WORDS.absence.add, locale)}
      emptyTitle={say(SCHEDULE_WORDS.absence.noAbsences, locale)}
      emptyText={say(SCHEDULE_WORDS.absence.noAbsencesText, locale)}
      items={absences}
      identify={(absence) => absence.id || `${absence.accountId}/${absence.startsOn}`}
      describe={(absence) => (
        <>
          <strong>{name(absence.accountId)}</strong>
          <small>
            {absence.startsOn === absence.endsOn
              ? day(absence.startsOn)
              : `${day(absence.startsOn)} – ${day(absence.endsOn)}`}
          </small>
        </>
      )}
      fields={(absence) => (
        <>
          {!absence && (
            <Select
              label={say(SCHEDULE_WORDS.absence.person, locale)}
              name="person"
              options={people.map(({ id, label }) => ({ value: id, label }))}
              defaultValue={people[0]?.id}
            />
          )}
          <DateRange
            label={say(SCHEDULE_WORDS.absence.days, locale)}
            words={dateRangeWords(locale)}
            locale={INTL_LOCALE[locale]}
            name="days"
            defaultValue={absence ? { start: absence.startsOn, end: absence.endsOn } : undefined}
            min={today}
            today={today}
          />
        </>
      )}
      readItem={readAbsence}
      onSave={(form, absence) => {
        const { accountId, startsOn, endsOn } = readAbsence(form, absence);
        return absence
          ? onUpdate({ absenceId: absence.id, startsOn, endsOn })
          : onCreate({ accountId, startsOn, endsOn });
      }}
      onDelete={(absence) => onDelete(absence.id)}
    />
  );
}
