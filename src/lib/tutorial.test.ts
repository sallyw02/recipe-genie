import { describe, expect, it } from "vitest";
import { TUTORIAL_SLIDES, tutorialPending } from "./tutorial";

describe("tutorial", () => {
  it("opens only for accounts that sign-up marked pending", () => {
    expect(tutorialPending({ tutorial: "pending" })).toBe(true);
    expect(tutorialPending({ tutorial: "seen" })).toBe(false);
    // Accounts from before the tutorial have no flag at all.
    expect(tutorialPending({})).toBe(false);
    expect(tutorialPending(undefined)).toBe(false);
    expect(tutorialPending(null)).toBe(false);
  });

  it("walks through the features in order", () => {
    expect(TUTORIAL_SLIDES.map((s) => s.title)).toEqual([
      "Plan your meals",
      "Add a meal",
      "Build a list for next week",
      "Edit, delete and clear items",
      "Save a recipe",
      "Import or create",
    ]);
  });

  it("gives every slide its own example", () => {
    const examples = TUTORIAL_SLIDES.map((s) => s.example);
    expect(new Set(examples).size).toBe(examples.length);
  });
});
