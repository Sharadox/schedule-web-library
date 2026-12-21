import type { ColumnType, Generated } from "kysely";

/** The four audit columns every table has, kept by the audit trigger. */
export interface AuditColumns {
  created_at: ColumnType<Date, Date | string | undefined, never>;
  created_by: ColumnType<string | null, string | null | undefined, never>;
  last_updated_at: ColumnType<Date | null, never, never>;
  last_updated_by: ColumnType<string | null, never, never>;
}

/** A row's own id: a UUIDv7 the database makes unless given. */
export interface Row extends AuditColumns {
  id: Generated<string>;
}

/** A table holding nothing but the appointment it marks (a state's fact). */
export interface AppointmentMark extends Row {
  appointment_id: string;
}

/** A span of time. */
export interface Span {
  starts_at: Date;
  ends_at: Date;
}

export interface TeamTable extends Row {
  identifier: string;
}

export interface TeamMemberTable extends Row {
  team_id: string;
  account_id: string;
}

export interface VehicleTable extends Row {
  name: string;
  plate: string;
}

export interface VehicleRetiredTable extends Row {
  vehicle_id: string;
}

export interface AppointmentTable extends Row, Span {
  address_id: string;
}

export interface AppointmentTeamTable extends AppointmentMark {
  team_id: string;
}

export interface AppointmentPersonTable extends AppointmentMark {
  account_id: string;
}

export interface AppointmentVehicleTable extends AppointmentMark {
  vehicle_id: string;
}

export interface AppointmentSlotTable extends AppointmentMark, Span {}

export interface AppointmentSlotChosenTable extends AppointmentMark {
  appointment_slot_id: string;
}

export interface AppointmentCanceledTable extends AppointmentMark {
  reason_text: string;
}

export interface AbsenceTable extends Row {
  account_id: string;
  /** Days (`yyyy-mm-dd`); read back as text by `to_char`. */
  starts_on: ColumnType<Date | string, string, string>;
  ends_on: ColumnType<Date | string, string, string>;
}

/** The schedule's tables, as Kysely sees them (the schema first in the search path). */
export interface ScheduleDatabase {
  team: TeamTable;
  team_member: TeamMemberTable;
  vehicle: VehicleTable;
  vehicle_retired: VehicleRetiredTable;
  appointment: AppointmentTable;
  appointment_team: AppointmentTeamTable;
  appointment_person: AppointmentPersonTable;
  appointment_vehicle: AppointmentVehicleTable;
  appointment_tentative: AppointmentMark;
  appointment_slot: AppointmentSlotTable;
  appointment_slot_chosen: AppointmentSlotChosenTable;
  appointment_confirmed: AppointmentMark;
  appointment_canceled: AppointmentCanceledTable;
  appointment_done: AppointmentMark;
  absence: AbsenceTable;
}
