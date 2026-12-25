import type { CalendarWords } from "@sharadox/interface-web-library/calendar/type";
import type { DateFieldWords } from "@sharadox/interface-web-library/date-field/type";
import type { DateRangeWords } from "@sharadox/interface-web-library/date-range/type";
import type { ScheduleLocale, ScheduleText } from "@sharadox/schedule-web-library/schedule-words/type";
import type { AppointmentState } from "@sharadox/schedule-web-library/schedule/type";

/**
 * Every word of the schedule screens, in English and European Portuguese: Title Case for labels, buttons and headings
 * (Portuguese with its small words in lowercase), sentences for the rest. Nothing here names a company.
 */
export const SCHEDULE_WORDS = {
  common: {
    add: { en: "Add", pt: "Adicionar" },
    edit: { en: "Edit", pt: "Editar" },
    save: { en: "Save", pt: "Guardar" },
    cancel: { en: "Cancel", pt: "Cancelar" },
    delete: { en: "Delete", pt: "Eliminar" },
    close: { en: "Close", pt: "Fechar" },
    done: { en: "Done.", pt: "Feito." },
    saved: { en: "Saved.", pt: "Guardado." },
    added: { en: "Added.", pt: "Adicionado." },
    deleted: { en: "Deleted.", pt: "Eliminado." },
    failed: { en: "That didn't work. Please try again.", pt: "Não resultou. Tente novamente." },
    loading: { en: "Loading…", pt: "A carregar…" },
    saving: { en: "Saving…", pt: "A guardar…" },
    all: { en: "All", pt: "Todos" },
    none: { en: "None", pt: "Nenhum" },
  },
  state: {
    tentative: { en: "Waiting for a Choice", pt: "À Espera de Escolha" },
    planned: { en: "To Confirm", pt: "Por Confirmar" },
    confirmed: { en: "Confirmed", pt: "Confirmada" },
    done: { en: "Done", pt: "Feita" },
    canceled: { en: "Canceled", pt: "Cancelada" },
  },
  appointment: {
    appointment: { en: "Visit", pt: "Visita" },
    when: { en: "When", pt: "Quando" },
    where: { en: "Where", pt: "Onde" },
    teams: { en: "Teams", pt: "Equipas" },
    people: { en: "People", pt: "Pessoas" },
    vehicles: { en: "Vehicles", pt: "Viaturas" },
    slots: { en: "Offered Times", pt: "Horas Propostas" },
    offerSlots: { en: "Offer Slots", pt: "Propor Horas" },
    setTime: { en: "Set Time", pt: "Definir Hora" },
    confirm: { en: "Confirm", pt: "Confirmar" },
    confirmed: { en: "Confirmed.", pt: "Confirmada." },
    finish: { en: "Mark Done", pt: "Marcar como Feita" },
    finished: { en: "Marked done.", pt: "Marcada como feita." },
    cancelVisit: { en: "Cancel Visit", pt: "Cancelar Visita" },
    canceled: { en: "Canceled.", pt: "Cancelada." },
    reason: { en: "Reason", pt: "Motivo" },
    keep: { en: "Keep Visit", pt: "Manter Visita" },
    start: { en: "Start", pt: "Início" },
    time: { en: "Time", pt: "Hora" },
    duration: { en: "Duration", pt: "Duração" },
    slot: { en: "Time", pt: "Hora" },
    offer: { en: "Offer", pt: "Propor" },
    offered: { en: "Times offered.", pt: "Horas propostas." },
    outsideHours: { en: "Outside Working Hours", pt: "Fora do Horário" },
    chooseTime: { en: "Choose a Time", pt: "Escolha uma Hora" },
    chooseText: {
      en: "Pick the time that suits you best; we confirm it at once.",
      pt: "Escolha a hora que mais lhe convém; confirmamos de imediato.",
    },
    choose: { en: "Confirm This Time", pt: "Confirmar Esta Hora" },
    chosen: { en: "Your visit is confirmed.", pt: "A sua visita está confirmada." },
    noSlots: { en: "No Times to Choose", pt: "Sem Horas para Escolher" },
    noSlotsText: {
      en: "We'll send you new times soon.",
      pt: "Vamos enviar-lhe novas horas em breve.",
    },
    filter: { en: "Show", pt: "Mostrar" },
    calendar: { en: "Calendar", pt: "Calendário" },
  },
  team: {
    teams: { en: "Teams", pt: "Equipas" },
    teamsText: {
      en: "Groups of people who go out together to do the work. A visit can be booked for a whole team.",
      pt: "Grupos de pessoas que saem juntas para fazer o trabalho. Uma visita pode ser marcada para uma equipa inteira.",
    },
    add: { en: "Add Team", pt: "Adicionar Equipa" },
    identifier: { en: "Identifier", pt: "Identificador" },
    identifierHint: { en: "Lowercase words joined by hyphens.", pt: "Palavras em minúsculas unidas por hífenes." },
    members: { en: "Members", pt: "Membros" },
    noMembers: { en: "No members yet.", pt: "Ainda sem membros." },
    noTeams: { en: "No Teams Yet", pt: "Ainda sem Equipas" },
    noTeamsText: {
      en: "Teams group the people who go on visits together.",
      pt: "As equipas juntam as pessoas que vão às visitas juntas.",
    },
  },
  vehicle: {
    vehicles: { en: "Vehicles", pt: "Viaturas" },
    vehiclesText: {
      en: "The vans and cars used for visits. A vehicle booked for one visit can't be booked for another at the same time.",
      pt: "As carrinhas e carros usados nas visitas. Uma viatura marcada para uma visita não pode ser marcada para outra à mesma hora.",
    },
    add: { en: "Add Vehicle", pt: "Adicionar Viatura" },
    name: { en: "Name", pt: "Nome" },
    plate: { en: "Plate", pt: "Matrícula" },
    retired: { en: "Retired", pt: "Retirada" },
    retiredText: {
      en: "Retired: it had visits, so it is kept for them.",
      pt: "Retirada: teve visitas, por isso fica guardada.",
    },
    noVehicles: { en: "No Vehicles Yet", pt: "Ainda sem Viaturas" },
    noVehiclesText: { en: "Vehicles show here once added.", pt: "As viaturas aparecem aqui depois de adicionadas." },
  },
  absence: {
    absences: { en: "Absences", pt: "Ausências" },
    absencesText: {
      en: "Days when someone is away, such as holidays or illness. No visit is booked for them on those days.",
      pt: "Dias em que alguém está ausente, como férias ou doença. Nesses dias não lhe é marcada nenhuma visita.",
    },
    add: { en: "Add Absence", pt: "Adicionar Ausência" },
    person: { en: "Person", pt: "Pessoa" },
    days: { en: "Days", pt: "Dias" },
    noAbsences: { en: "No Absences", pt: "Sem Ausências" },
    noAbsencesText: {
      en: "Holidays and leave show here once added.",
      pt: "As férias e licenças aparecem aqui depois de adicionadas.",
    },
  },
  conflict: {
    team: { en: "The team has another visit then.", pt: "A equipa tem outra visita a essa hora." },
    person: { en: "Someone has another visit then.", pt: "Alguém tem outra visita a essa hora." },
    vehicle: { en: "The vehicle is booked then.", pt: "A viatura está ocupada a essa hora." },
    absence: { en: "Someone is away that day.", pt: "Alguém está ausente nesse dia." },
    "vehicle-retired": { en: "The vehicle is retired.", pt: "A viatura foi retirada." },
    "working-hours": { en: "It is outside working hours.", pt: "É fora do horário de trabalho." },
  },
  refusal: {
    "team-missing": { en: "That team no longer exists.", pt: "Essa equipa já não existe." },
    "vehicle-missing": { en: "That vehicle no longer exists.", pt: "Essa viatura já não existe." },
    "absence-missing": { en: "That absence no longer exists.", pt: "Essa ausência já não existe." },
    "appointment-missing": { en: "That visit no longer exists.", pt: "Essa visita já não existe." },
    "slot-missing": { en: "That time is no longer offered.", pt: "Essa hora já não está proposta." },
    "account-missing": { en: "That person no longer exists.", pt: "Essa pessoa já não existe." },
    "identifier-invalid": {
      en: "Use lowercase letters and digits, words joined by hyphens.",
      pt: "Use letras minúsculas e algarismos, palavras unidas por hífenes.",
    },
    "vehicle-invalid": { en: "Give the vehicle a name and a plate.", pt: "Indique o nome e a matrícula da viatura." },
    "time-invalid": {
      en: "The end must come after the start, within a week.",
      pt: "O fim tem de ser depois do início, no máximo uma semana.",
    },
    "slots-invalid": {
      en: "Offer from 1 to 10 different times, each ending after it starts.",
      pt: "Proponha de 1 a 10 horas diferentes, cada uma a terminar depois de começar.",
    },
    "absence-invalid": {
      en: "The last day must be on or after the first, within a year.",
      pt: "O último dia tem de ser igual ou posterior ao primeiro, no máximo um ano.",
    },
    "reason-invalid": { en: "Say why, in up to 2,000 characters.", pt: "Indique o motivo, até 2000 caracteres." },
    "identifier-taken": { en: "Another team has that identifier.", pt: "Outra equipa tem esse identificador." },
    "plate-taken": { en: "Another vehicle has that plate.", pt: "Outra viatura tem essa matrícula." },
    "team-in-use": {
      en: "A visit books this team: take it off the visit first.",
      pt: "Uma visita usa esta equipa: retire-a da visita primeiro.",
    },
    "appointment-conflict": { en: "That time doesn't work.", pt: "Essa hora não é possível." },
    "time-past": { en: "That time has passed.", pt: "Essa hora já passou." },
    "appointment-closed": { en: "The visit is done or canceled.", pt: "A visita está feita ou cancelada." },
    "appointment-tentative": {
      en: "The visit waits for the client's choice.",
      pt: "A visita está à espera da escolha do cliente.",
    },
    "appointment-not-tentative": { en: "There are no times to choose.", pt: "Não há horas para escolher." },
    "appointment-confirmed": { en: "The visit is already confirmed.", pt: "A visita já está confirmada." },
    "appointment-not-confirmed": { en: "Confirm the visit first.", pt: "Confirme a visita primeiro." },
  },
} satisfies Record<string, Record<string, ScheduleText>>;

/**
 * A text in the reader's language.
 *
 * @example
 * say(SCHEDULE_WORDS.appointment.offerSlots, "pt"); // "Propor Horas"
 */
export function say(text: ScheduleText, locale: ScheduleLocale): string {
  return text[locale];
}

/** A refusal's machine reason (`time-past`), as against one an application already put in words. */
const IDENTIFIER = /^[a-z0-9-]*$/;

/**
 * The words of a refusal's reason, and of each conflict it carries (a schedule function's); a reason the application
 * already put in words (anything but a kebab-case identifier: a sentence) as it is; any other, a generic sentence.
 *
 * @example
 * explainScheduleRefusal({ reason: "appointment-conflict", conflicts: [{ kind: "vehicle" }] }, "en");
 * // "That time doesn't work. The vehicle is booked then."
 * explainScheduleRefusal({ reason: "This job has no address yet." }, "en"); // as it is
 */
export function explainScheduleRefusal(
  { reason, conflicts = [] }: { reason: string; conflicts?: readonly { kind: string }[] },
  locale: ScheduleLocale,
): string {
  const known = (SCHEDULE_WORDS.refusal as Record<string, ScheduleText>)[reason];
  if (!known) return IDENTIFIER.test(reason) ? SCHEDULE_WORDS.common.failed[locale] : reason;
  const kinds = [...new Set(conflicts.map(({ kind }) => kind))];
  const details = kinds
    .map((kind) => (SCHEDULE_WORDS.conflict as Record<string, ScheduleText>)[kind]?.[locale])
    .filter(Boolean);
  return [known[locale], ...details].join(" ");
}

/**
 * An appointment state's words.
 *
 * @example
 * stateWords("tentative", "en"); // "Waiting for a Choice"
 */
export function stateWords(state: AppointmentState, locale: ScheduleLocale): string {
  return SCHEDULE_WORDS.state[state][locale];
}

const MONTH = {
  previousMonth: { en: "Previous Month", pt: "Mês Anterior" },
  nextMonth: { en: "Next Month", pt: "Mês Seguinte" },
};

/**
 * The interface calendar's words.
 *
 * @example
 * <Calendar words={calendarWords("pt")} … />
 */
export function calendarWords(locale: ScheduleLocale): CalendarWords {
  const pt = locale === "pt";
  return {
    views: pt ? "Vista" : "View",
    day: pt ? "Dia" : "Day",
    week: pt ? "Semana" : "Week",
    month: pt ? "Mês" : "Month",
    today: pt ? "Hoje" : "Today",
    previous: pt ? "Anterior" : "Previous",
    next: pt ? "Seguinte" : "Next",
    more: (count) => (pt ? `Mais ${count}` : `${count} More`),
  };
}

/**
 * The interface date field's words.
 *
 * @example
 * <DateTimeField words={dateFieldWords("en")} … />
 */
export function dateFieldWords(locale: ScheduleLocale): DateFieldWords {
  return {
    previousMonth: MONTH.previousMonth[locale],
    nextMonth: MONTH.nextMonth[locale],
    chooseDate: locale === "pt" ? "Escolher uma Data" : "Choose a Date",
  };
}

/**
 * The interface date range's words.
 *
 * @example
 * <DateRange words={dateRangeWords("en")} … />
 */
export function dateRangeWords(locale: ScheduleLocale): DateRangeWords {
  const pt = locale === "pt";
  return {
    previousMonth: MONTH.previousMonth[locale],
    nextMonth: MONTH.nextMonth[locale],
    chooseDates: pt ? "Escolher Datas" : "Choose Dates",
    start: pt ? "Início" : "Start",
    end: pt ? "Fim" : "End",
  };
}
