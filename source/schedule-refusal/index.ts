import type { Conflict } from "@sharadox/schedule-web-library/schedule/type";
import type { ScheduleRefusalReason } from "@sharadox/schedule-web-library/schedule-refusal/type";

/**
 * What a schedule function throws when it refuses: an expected answer for the caller (an API's 400 or 409, a screen's
 * notification), never a crash. An `appointment-conflict` carries what is in the way.
 *
 * @example
 * throw new ScheduleRefusal("appointment-conflict", [{ kind: "vehicle", vehicleId, appointmentId }]);
 */
export class ScheduleRefusal extends Error {
  readonly reason: ScheduleRefusalReason;
  readonly conflicts: readonly Conflict[];
  constructor(reason: ScheduleRefusalReason, conflicts: readonly Conflict[] = []) {
    super(reason);
    this.name = "ScheduleRefusal";
    this.reason = reason;
    this.conflicts = conflicts;
  }
}

/**
 * Whether something thrown is a `ScheduleRefusal`.
 *
 * @example
 * if (isScheduleRefusal(error)) return { refused: error.reason, conflicts: error.conflicts };
 */
export function isScheduleRefusal(error: unknown): error is ScheduleRefusal {
  return error instanceof ScheduleRefusal;
}
