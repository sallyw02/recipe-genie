import { describe, expect, it } from "vitest";
import { isFolded, isStaple } from "./staples";

describe("staples", () => {
  it("knows common pantry items in English and Chinese", () => {
    for (const name of ["salt", "Sea Salt", "black peppercorns", "pepper", "chili flakes", "olive oil", "water", "light soy sauce", "sesame oil"]) {
      expect(isStaple(name)).toBe(true);
    }
  });

  it("leaves fresh things and unrelated items off", () => {
    for (const name of ["eggs", "milk", "butter", "garlic", "ginger", "onion", "bell pepper", "salted butter"]) {
      expect(isStaple(name)).toBe(false);
    }
  });

  it("folds have-it items and staples, but not added-back or ticked ones", () => {
    expect(isFolded({ name: "butter", checked: false, have: true })).toBe(true);
    expect(isFolded({ name: "salt", checked: false })).toBe(true);
    expect(isFolded({ name: "salt", checked: false, keep: true })).toBe(false);
    expect(isFolded({ name: "salt", checked: true })).toBe(false);
    expect(isFolded({ name: "butter", checked: false })).toBe(false);
  });
});
