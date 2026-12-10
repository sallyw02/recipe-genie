import { describe, expect, it } from "vitest";
import { TUTORIAL_STEPS, tutorialPending } from "./tutorial";

describe("tutorial", () => {
  it("opens only for accounts that sign-up marked pending", () => {
    expect(tutorialPending({ tutorial: "pending" })).toBe(true);
    expect(tutorialPending({ tutorial: "seen" })).toBe(false);
    // Accounts from before the tutorial have no flag at all.
    expect(tutorialPending({})).toBe(false);
    expect(tutorialPending(undefined)).toBe(false);
    expect(tutorialPending(null)).toBe(false);
  });

  it("visits the pages in the order of the walkthrough", () => {
    expect(TUTORIAL_STEPS.map((s) => s.path)).toEqual(["/", "/plan", "/plan", "/shopping", "/shopping", "/", "/recipes", "/recipes/new"]);
  });

  it("points every step at its own element", () => {
    const targets = TUTORIAL_STEPS.map((s) => s.target);
    expect(new Set(targets).size).toBe(targets.length);
  });
});
