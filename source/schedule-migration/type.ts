/** Where schedule-web-library's tables go, and what they reference outside it. */
export interface ScheduleMigrationOptions {
  /** The schema of the tables (`platform` by default). */
  schema?: string;
  /** The accounts' table, which team members, appointment people and absences reference (`account.account` by default). */
  accountTable?: string;
  /** The table of whoever acts, which the audit columns reference (`account.application_account` by default). */
  actorTable?: string;
}

/** A column naming a thing of another library, which an application composing both may give a foreign key. */
export interface ScheduleOutsideReference {
  table: string;
  column: string;
  /** The other library's table (`address`, from party-web-library). */
  references: string;
}
