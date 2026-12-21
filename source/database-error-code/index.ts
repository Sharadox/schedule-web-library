/**
 * The SQLSTATE code of a database error (`23505` for a unique key, `23503` for a foreign key, `23P01` for an
 * overlap), or undefined for anything else thrown.
 *
 * @example
 * if (databaseErrorCode(error) === "23505") throw new ScheduleRefusal("identifier-taken");
 */
export function databaseErrorCode(error: unknown): string | undefined {
  if (typeof error !== "object" || error === null || !("code" in error)) return undefined;
  return typeof error.code === "string" ? error.code : undefined;
}
