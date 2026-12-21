import { sql, type Kysely } from "kysely";
import { findConflicts } from "@sharadox/schedule-web-library/conflict-find";
import { databaseErrorCode } from "@sharadox/schedule-web-library/database-error-code";
import { selectAppointments } from "@sharadox/schedule-web-library/appointment-select";
import { ScheduleRefusal } from "@sharadox/schedule-web-library/schedule-refusal";
import type { ConflictRequest } from "@sharadox/schedule-web-library/conflict-find/type";
import type { ScheduleDatabase } from "@sharadox/schedule-web-library/schedule-database/type";
import type {
  Appointment,
  ScheduleConfiguration,
  ScheduleEventName,
  ScheduleOptions,
  ScheduleResources,
  TimeSpan,
} from "@sharadox/schedule-web-library/schedule/type";

const WEEK = 7 * 86_400_000;

/**
 * Checks a time span: real instants, the end after the start, at most a week long. Refuses `time-invalid` (or
 * `reason` when given).
 *
 * @example
 * checkSpan({ startsAt, endsAt });
 */
export function checkSpan(
  { startsAt, endsAt }: TimeSpan,
  reason: "time-invalid" | "slots-invalid" = "time-invalid",
): void {
  const length = endsAt.getTime() - startsAt.getTime();
  if (!(length > 0 && length <= WEEK)) throw new ScheduleRefusal(reason);
}

/**
 * Puts what an appointment books to exactly the lists given (a list left out stays as it was).
 *
 * @example
 * await writeResources(transaction, appointmentId, { teamIds: [fitters], vehicleIds: [] });
 */
export async function writeResources(
  transaction: Kysely<ScheduleDatabase>,
  appointmentId: string,
  { teamIds, accountIds, vehicleIds }: ScheduleResources,
): Promise<void> {
  const lists = [
    ["appointment_team", "team_id", teamIds],
    ["appointment_person", "account_id", accountIds],
    ["appointment_vehicle", "vehicle_id", vehicleIds],
  ] as const;
  for (const [table, column, values] of lists) {
    if (values === undefined) continue;
    await transaction.deleteFrom(table).where("appointment_id", "=", appointmentId).execute();
    const unique = [...new Set(values)];
    if (unique.length === 0) continue;
    await sql`insert into ${sql.table(table)} (appointment_id, ${sql.ref(column)})
      select ${appointmentId}::uuid, unnest(${`{${unique.join(",")}}`}::uuid[])`.execute(transaction);
  }
}

/**
 * Refuses `appointment-conflict` (with the conflicts) when anything stands in the way of the time.
 *
 * @example
 * await refuseConflicts(transaction, { startsAt, endsAt, teamIds }, configuration);
 */
export async function refuseConflicts(
  transaction: Kysely<ScheduleDatabase>,
  request: ConflictRequest,
  configuration: ScheduleConfiguration,
): Promise<void> {
  const conflicts = await findConflicts(transaction, request, configuration);
  if (conflicts.length > 0) throw new ScheduleRefusal("appointment-conflict", conflicts);
}

/**
 * Runs the checks Postgres would run at commit now (an overlap that raced past `refuseConflicts`, an impossible state),
 * so the refusal comes from here even inside a caller's transaction; and turns a missing team, vehicle or Account into
 * its refusal.
 *
 * @example
 * await settle(transaction, () => writeResources(transaction, id, resources));
 */
export async function settle<Result>(
  transaction: Kysely<ScheduleDatabase>,
  work: () => Promise<Result>,
): Promise<Result> {
  try {
    const result = await work();
    await sql`set constraints appointment_overlap_check, appointment_state_check immediate`.execute(transaction);
    await sql`set constraints appointment_overlap_check, appointment_state_check deferred`.execute(transaction);
    return result;
  } catch (error) {
    const code = databaseErrorCode(error);
    if (code === "23P01") throw new ScheduleRefusal("appointment-conflict");
    if (code === "23503") {
      const constraint = String((error as { constraint?: string }).constraint);
      if (constraint.startsWith("appointment_team")) throw new ScheduleRefusal("team-missing");
      if (constraint.startsWith("appointment_vehicle")) throw new ScheduleRefusal("vehicle-missing");
      throw new ScheduleRefusal("account-missing");
    }
    throw error;
  }
}

/**
 * Locks an appointment for the rest of the transaction and reads it. Refuses `appointment-missing`, and
 * `appointment-closed` when it is done or canceled unless `closed` is allowed.
 *
 * @example
 * const appointment = await lockAppointment(transaction, appointmentId);
 */
export async function lockAppointment(
  transaction: Kysely<ScheduleDatabase>,
  appointmentId: string,
  { closed = false }: { closed?: boolean } = {},
): Promise<Appointment> {
  const found = await transaction
    .selectFrom("appointment")
    .select("id")
    .where("id", "=", appointmentId)
    .forUpdate()
    .executeTakeFirst();
  if (!found) throw new ScheduleRefusal("appointment-missing");
  const [appointment] = await selectAppointments(transaction, { ids: [appointmentId] });
  if (!closed && (appointment!.state === "done" || appointment!.state === "canceled")) {
    throw new ScheduleRefusal("appointment-closed");
  }
  return appointment!;
}

/**
 * Reads the appointment as it is now and tells the application (`onEvent`), in the transaction. Returns it.
 *
 * @example
 * return announce(transaction, options, "appointment-confirmed", appointmentId);
 */
export async function announce(
  transaction: Kysely<ScheduleDatabase>,
  { onEvent }: ScheduleOptions,
  name: ScheduleEventName,
  appointmentId: string,
): Promise<Appointment> {
  const [appointment] = await selectAppointments(transaction, { ids: [appointmentId] });
  await onEvent?.({ name, appointment: appointment! }, transaction);
  return appointment!;
}
