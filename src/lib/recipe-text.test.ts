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

  it("splits a 、 list under the heading and strips keycap step numbers", () => {
    const r = splitRecipeText(`食材：
苹果、鸡蛋、面粉、黑芝麻
\t
做法：
1️⃣准备一个苹果一颗鸡蛋，将苹果切成苹果丁
2️⃣倒入两勺面粉，打入一颗鸡蛋
10️⃣空气炸锅180度烤15分钟`);
    expect(r.ingredients).toEqual(["苹果", "鸡蛋", "面粉", "黑芝麻"]);
    expect(r.steps).toEqual(["准备一个苹果一颗鸡蛋，将苹果切成苹果丁", "倒入两勺面粉，打入一颗鸡蛋", "空气炸锅180度烤15分钟"]);
  });

  it("keeps an English ingredient with a comma as one line", () => {
    const r = splitRecipeText("Ingredients\nsalt, to taste\n2 eggs, beaten\nMethod\nMix");
    expect(r.ingredients).toEqual(["salt, to taste", "2 eggs, beaten"]);
  });
});
