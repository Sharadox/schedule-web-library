import type { Kysely } from "kysely";
import type { z } from "zod";
import type { ScheduleDatabase } from "@sharadox/schedule-web-library/schedule-database/type";

/** The four ways of an Action in the account system. */
export type ScheduleOperationWay = "create" | "read" | "write" | "delete";

/**
 * One operation an API (and an agent) can call, declared once: its name (`<object>-<verb>`, served at
 * `/api/<object>/<verb>`), the way of the Action it needs (the application picks the Action: `appointment`, `team`, `vehicle`, `absence`, or a client's `own-work` for choosing a slot),
 * what it does, its input and output schemas, and what runs it with the parsed input.
 */
export interface ScheduleOperation<Input extends z.ZodType = z.ZodType, Output extends z.ZodType = z.ZodType> {
  name: string;
  way: ScheduleOperationWay;
  description: string;
  input: Input;
  output: Output;
  run: (database: Kysely<ScheduleDatabase>, input: z.infer<Input>) => Promise<z.infer<Output>>;
}
