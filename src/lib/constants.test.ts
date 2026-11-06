import { describe, expect, it } from "vitest";
import { isRowId } from "./constants";

describe("isRowId", () => {
  it("accepts IDs Postgres can store", () => {
    expect(isRowId(1)).toBe(true);
    expect(isRowId(2147483647)).toBe(true);
  });

  it("rejects values that would make Postgres raise an error", () => {
    expect(isRowId(NaN)).toBe(false);
    expect(isRowId(1.5)).toBe(false);
    expect(isRowId(0)).toBe(false);
    expect(isRowId(2147483648)).toBe(false);
  });
});
