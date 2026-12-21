import type { MemoryDatabase } from "@sharadox/database-web-library/memory-database/type";
import type { ScheduleDatabase } from "@sharadox/schedule-web-library/schedule-database/type";

/** A migrated schedule database in memory, with stand-ins for the account system's tables. */
export interface TestScheduleDatabase extends MemoryDatabase<ScheduleDatabase> {
  /** Adds a row to the stand-in `account.account`, returning its id. */
  createAccount: () => Promise<string>;
  /** Adds a row to the stand-in `account.application_account` (whoever acts, for the audit columns), returning its id. */
  createActor: () => Promise<string>;
  /** Deletes a stand-in account (its team memberships, appointment links and absences go with it). */
  deleteAccount: (accountId: string) => Promise<void>;
}
