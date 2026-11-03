import { describe, expect, it } from "vitest";
import { isFoldedStaple, matchStaple, nearStaple, parseStapleNames, presetCovers, stockedIndex, type Staple } from "./staples";

const staple = (name: string, extra: Partial<Staple> = {}): Staple => ({ id: 0, name, low: false, covers: [], ...extra });

describe("staples", () => {
  it("normalizes typed names", () => {
    expect(parseStapleNames("Salt, Light Soy Sauce\nchili flakes，生抽, salt")).toEqual([
      "salt", "light soy sauce", "chili flake", "生抽",
    ]);
  });

  it("lets a specific staple cover a general ingredient, not the reverse", () => {
    const index = stockedIndex([staple("light soy sauce"), staple("salt")]);
    expect(matchStaple("soy sauce", index)).toBe("light soy sauce");
    expect(matchStaple("light soy sauce", index)).toBe("light soy sauce");
    expect(matchStaple("dark soy sauce", index)).toBeNull();
    expect(matchStaple("sea salt", index)).toBeNull();
    expect(matchStaple("salt", index)).toBe("salt");
  });

  it("uses learned and preset pairings", () => {
    const index = stockedIndex([staple("salt", { covers: presetCovers("salt") }), staple("bread flour", { covers: ["strong flour"] })]);
    expect(matchStaple("sea salt", index)).toBe("salt");
    expect(matchStaple("kosher salt", index)).toBe("salt");
    expect(matchStaple("strong flour", index)).toBe("bread flour");
    expect(matchStaple("cake flour", index)).toBeNull();
  });

  it("asks about near matches it hasn't been told about", () => {
    const index = stockedIndex([staple("salt"), staple("flour")]);
    expect(nearStaple("sea salt", index)).toBe("salt");
    expect(nearStaple("bread flour", index)).toBe("flour");
    expect(nearStaple("unsalted butter", index)).toBeNull();
    expect(nearStaple("salt", index)).toBeNull();
  });

  it("matches Chinese pantry names to English staples", () => {
    const index = stockedIndex([staple("生抽"), staple("盐", { covers: presetCovers("盐") })]);
    expect(matchStaple("soy sauce", index)).toBe("生抽");
    expect(matchStaple("酱油", index)).toBe("生抽");
    expect(matchStaple("老抽", index)).toBeNull();
    expect(matchStaple("sea salt", index)).toBe("盐");
  });

  it("ignores staples that are running low", () => {
    const index = stockedIndex([staple("dark soy sauce", { low: true })]);
    expect(matchStaple("soy sauce", index)).toBeNull();
  });

  it("folds have-it items and covered staples, but not kept or ticked ones", () => {
    const index = stockedIndex([staple("salt")]);
    expect(isFoldedStaple({ name: "butter", checked: false, have: true }, index)).toBe(true);
    expect(isFoldedStaple({ name: "salt", checked: false }, index)).toBe(true);
    expect(isFoldedStaple({ name: "salt", checked: false, keep: true }, index)).toBe(false);
    expect(isFoldedStaple({ name: "salt", checked: true }, index)).toBe(false);
  });
});
