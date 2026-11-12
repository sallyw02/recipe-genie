import { describe, expect, it } from "vitest";
import { aggregateIngredients, classifyAisle, formatAmount, parseIngredientBlock, parseIngredientLine } from "./ingredients";

describe("parseIngredientLine", () => {
  const cases: [string, number | null, string | null, string, string | null][] = [
    ["2 1/2 cups all-purpose flour, sifted", 2.5, "cup", "all-purpose flour", "sifted"],
    ["1½ tsp salt", 1.5, "tsp", "salt", null],
    ["3 large eggs", 3, null, "eggs", "large"],
    ["2-3 cloves garlic, minced", 3, "clove", "garlic", "minced"],
    ["1 (14 oz) can diced tomatoes", 1, "can", "diced tomatoes", "14 oz"],
    ["Salt and pepper to taste", null, null, "Salt and pepper", "to taste"],
    ["200g butter", 200, "g", "butter", null],
    ["200g/7oz caster sugar", 200, "g", "caster sugar", null],
    ["2 T olive oil", 2, "tbsp", "olive oil", null],
    ["1 t baking soda", 1, "tsp", "baking soda", null],
    ["a pinch of nutmeg", 1, "pinch", "nutmeg", null],
    ["4 fl oz cream", 4, "fl oz", "cream", null],
    ["- 1 onion", 1, null, "onion", null],
    ["Flour 200g", 200, "g", "Flour", null],
    ["Eggs 2", 2, null, "Eggs", null],
    ["Light soy sauce 2 tbsp", 2, "tbsp", "Light soy sauce", null],
    ["Chicken thighs x 4", 4, null, "Chicken thighs", null],
    ["Juice of 1 lemon", null, null, "Juice of 1 lemon", null],
    ["half a small white onion", 0.5, null, "white onion", "small"],
    ["Half an avocado", 0.5, null, "avocado", null],
    ["half cup milk", 0.5, "cup", "milk", null],
    ["half and half", null, null, "half and half", null],
    ["half & half", null, null, "half & half", null],
    ["spaghetti, enough for 2 servings", null, null, "spaghetti", "enough for 2 servings"],
  ];
  it.each(cases)("%s", (line, quantity, unit, name, note) => {
    const p = parseIngredientLine(line);
    expect({ quantity: p.quantity, unit: p.unit, name: p.name, note: p.note }).toEqual({ quantity, unit, name, note });
  });
});

describe("parseIngredientBlock", () => {
  it("splits combined lines without an amount", () => {
    const names = (text: string) => parseIngredientBlock(text).map((p) => [p.name, p.note]);
    expect(names("Salt and pepper to taste")).toEqual([["Salt", "to taste"], ["pepper", "to taste"]]);
    expect(names("salt & freshly ground black pepper")).toEqual([["salt", null], ["freshly ground black pepper", null]]);
    expect(names("1 tsp salt and pepper")).toEqual([["salt and pepper", null]]);
    expect(names("1 cup half and half")).toEqual([["half and half", null]]);
    expect(names("sweet and sour sauce")).toEqual([["sweet and sour sauce", null]]);
  });
});

describe("aggregateIngredients", () => {
  it("sums compatible units and scales by servings", () => {
    const items = aggregateIngredients([
      { name: "flour", quantity: 1, unit: "cup", source: "Bread" },
      { name: "Flour", quantity: 2, unit: "tbsp", source: "Pancakes", factor: 2 },
      { name: "eggs", quantity: 2, unit: null, source: "Pancakes" },
      { name: "egg", quantity: 1, unit: null, source: "Bread" },
    ]);
    const flour = items.find((i) => i.name === "flour")!;
    expect(flour.unit).toBe("cup");
    expect(flour.display).toBe("1 1/4 cup");
    expect(flour.sources.sort()).toEqual(["Bread", "Pancakes"]);
    expect(items.find((i) => i.name === "egg")!.display).toBe("3");
  });

  it("converts mixed metric and US mass to metric", () => {
    const [butter] = aggregateIngredients([
      { name: "butter", quantity: 100, unit: "g" },
      { name: "butter", quantity: 4, unit: "oz" },
    ]);
    expect(butter.display).toBe("213 g");
  });

  it("keeps non-convertible units separate and folds to-taste lines in", () => {
    const items = aggregateIngredients([
      { name: "garlic", quantity: 3, unit: "clove", source: "A" },
      { name: "garlic", quantity: 1, unit: "head", source: "B" },
      { name: "salt", quantity: null, unit: null, source: "A" },
      { name: "salt", quantity: 1, unit: "tsp", source: "B" },
    ]);
    expect(items.filter((i) => i.name === "garlic").map((i) => i.display).sort()).toEqual(["1 head", "3 cloves"]);
    const salt = items.filter((i) => i.name === "salt");
    expect(salt).toHaveLength(1);
    expect(salt[0].sources.sort()).toEqual(["A", "B"]);
  });

  it("puts canned goods in the pantry", () => {
    const [tomatoes] = aggregateIngredients([{ name: "tomatoes", quantity: 1, unit: "can" }]);
    expect(tomatoes.aisle).toBe("Pantry");
  });

  it("rolls large metric amounts into kg and l", () => {
    const items = aggregateIngredients([
      { name: "milk", quantity: 600, unit: "ml" },
      { name: "milk", quantity: 0.5, unit: "l" },
      { name: "rice", quantity: 0.5, unit: "kg" },
      { name: "rice", quantity: 600, unit: "g" },
    ]);
    expect(items.find((i) => i.name === "milk")!.display).toBe("1.1 l");
    expect(items.find((i) => i.name === "rice")!.display).toBe("1.1 kg");
  });
});

describe("formatAmount", () => {
  it("rounds to kitchen fractions", () => {
    expect(formatAmount(0.33, "cup")).toBe("1/3");
    expect(formatAmount(1.74, "cup")).toBe("1 3/4");
    expect(formatAmount(2.97, null)).toBe("3");
    expect(formatAmount(12.3, null)).toBe("12.5");
  });
});

describe("classifyAisle", () => {
  it.each([
    ["chicken stock", "Pantry"],
    ["chicken thighs", "Meat & Seafood"],
    ["garlic powder", "Spices & Seasonings"],
    ["garlic", "Produce"],
    ["ground beef", "Meat & Seafood"],
    ["unsalted butter", "Dairy, Eggs & Tofu"],
    ["peanut butter", "Pantry"],
    ["eggplant", "Produce"],
    ["red bell pepper", "Produce"],
    ["black pepper", "Spices & Seasonings"],
    ["light soy sauce", "Pantry"],
    ["rolled oat", "Pantry"],
    ["chia seed", "Pantry"],
    ["kalamata olive", "Pantry"],
    ["olive oil", "Pantry"],
    ["garam masala", "Spices & Seasonings"],
  ])("%s → %s", (name, aisle) => {
    expect(classifyAisle(name)).toBe(aisle);
  });
});
