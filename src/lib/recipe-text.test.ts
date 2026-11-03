import { describe, expect, it } from "vitest";
import { splitRecipeText } from "./recipe-text";

describe("splitRecipeText", () => {
  it("splits an English caption by headings", () => {
    const r = splitRecipeText(`Miso salmon 🐟
Weeknight favourite!

INGREDIENTS:
• 2 salmon fillets
• 1 tbsp miso

Method
1. Mix miso.
2) Bake 12 min.

#salmon #dinner`);
    expect(r.title).toBe("Miso salmon 🐟");
    expect(r.ingredients).toEqual(["2 salmon fillets", "1 tbsp miso"]);
    expect(r.steps).toEqual(["Mix miso.", "Bake 12 min."]);
    expect(r.notes).toEqual(["Weeknight favourite!"]);
  });

  it("splits a RedNote-style Chinese caption", () => {
    const r = splitRecipeText(`番茄炒蛋
食材：番茄2个、鸡蛋3个
做法：
① 鸡蛋打散
② 番茄切块`);
    expect(r.title).toBe("番茄炒蛋");
    expect(r.ingredients).toEqual(["番茄2个", "鸡蛋3个"]);
    expect(r.steps).toEqual(["鸡蛋打散", "番茄切块"]);
  });
});
