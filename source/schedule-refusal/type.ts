/**
 * Why a schedule function refused (a reason key; words for it come from `SCHEDULE_WORDS` or the application):
 *
 * - `team-missing`, `vehicle-missing`, `absence-missing`, `appointment-missing`, `slot-missing`, `account-missing`:
 *   no such thing;
 * - `identifier-invalid`, `vehicle-invalid`, `time-invalid`, `slots-invalid`, `absence-invalid`, `reason-invalid`: a
 *   value that isn't one (a time ending before it starts, slots repeated or more than the maximum);
 * - `identifier-taken`, `plate-taken`: another team or vehicle has it;
 * - `team-in-use`: an appointment books the team (take it off first);
 * - `appointment-conflict`: the time overlaps another booking of a team, a person or a vehicle, an absence, a
 *   retired vehicle, or falls outside working hours (the refusal lists the conflicts);
 * - `time-past`: a slot offered or chosen in the past;
 * - `appointment-closed`: the appointment is done or canceled;
 * - `appointment-tentative`: it waits for the client's choice (confirm it by choosing a slot, or set a time);
 * - `appointment-not-tentative`: no slots wait for a choice;
 * - `appointment-confirmed`: already confirmed; `appointment-not-confirmed`: finished before it was confirmed.
 */
export type ScheduleRefusalReason =
  | "team-missing"
  | "vehicle-missing"
  | "absence-missing"
  | "appointment-missing"
  | "slot-missing"
  | "account-missing"
  | "identifier-invalid"
  | "vehicle-invalid"
  | "time-invalid"
  | "slots-invalid"
  | "absence-invalid"
  | "reason-invalid"
  | "identifier-taken"
  | "plate-taken"
  | "team-in-use"
  | "appointment-conflict"
  | "time-past"
  | "appointment-closed"
  | "appointment-tentative"
  | "appointment-not-tentative"
  | "appointment-confirmed"
  | "appointment-not-confirmed";
