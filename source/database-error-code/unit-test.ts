import { expect, test } from "vitest";
import { databaseErrorCode } from "@sharadox/schedule-web-library/database-error-code";

test("reads a database error's code, and nothing from anything else", () => {
  expect(databaseErrorCode(Object.assign(new Error("duplicate"), { code: "23505" }))).toBe("23505");
  expect(databaseErrorCode({ code: 23505 })).toBeUndefined();
  expect(databaseErrorCode(new Error("plain"))).toBeUndefined();
  expect(databaseErrorCode(null)).toBeUndefined();
  expect(databaseErrorCode("text")).toBeUndefined();
});
