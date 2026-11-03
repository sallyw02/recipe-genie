import { describe, expect, it } from "vitest";
import { addDays, nextWeekStart, startOfWeek } from "./dates";

describe("dates", () => {
  it("finds Monday-based weeks", () => {
    expect(startOfWeek("2026-11-04")).toBe("2026-11-02");
    expect(startOfWeek("2026-11-08")).toBe("2026-11-02");
    expect(nextWeekStart("2026-11-08")).toBe("2026-11-09");
  });
  it("adds days across month and DST boundaries", () => {
    expect(addDays("2026-10-31", 2)).toBe("2026-11-02");
    expect(addDays("2026-03-07", 2)).toBe("2026-03-09");
  });
});
