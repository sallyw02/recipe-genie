import { describe, expect, it } from "vitest";
import { capitalizeTitle, extractLink, splitRecipeText } from "./recipe-text";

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

  it("reads a comma list after the heading and strips circled step numbers", () => {
    const r = splitRecipeText(`Tomato egg stir-fry
Ingredients: 2 tomatoes, 3 eggs
Method:
① Beat the eggs
② Cut the tomatoes`);
    expect(r.title).toBe("Tomato egg stir-fry");
    expect(r.ingredients).toEqual(["2 tomatoes", "3 eggs"]);
    expect(r.steps).toEqual(["Beat the eggs", "Cut the tomatoes"]);
  });

  it("strips keycap step numbers", () => {
    const r = splitRecipeText(`Ingredients:
1 apple
\t
Method:
1️⃣Dice the apple
2️⃣Add two spoons of flour
10️⃣Air fry at 180 degrees for 15 minutes`);
    expect(r.ingredients).toEqual(["1 apple"]);
    expect(r.steps).toEqual(["Dice the apple", "Add two spoons of flour", "Air fry at 180 degrees for 15 minutes"]);
  });

  it("keeps an English ingredient with a comma as one line", () => {
    const r = splitRecipeText("Ingredients\nsalt, to taste\n2 eggs, beaten\nMethod\nMix");
    expect(r.ingredients).toEqual(["salt, to taste", "2 eggs, beaten"]);
  });
});

describe("extractLink", () => {
  it("pulls the link out of RedNote share text", () => {
    const r = extractLink("【Garlic noodles】 http://xhslink.com/o/AbC123 复制后打开【小红书】查看笔记！");
    expect(r.link).toBe("http://xhslink.com/o/AbC123");
    expect(r.text).toBe("【Garlic noodles】  复制后打开【小红书】查看笔记！");
  });

  it("finds a link in the middle of a caption and keeps the rest", () => {
    const r = extractLink("Miso salmon\nFrom https://www.example.com/miso-salmon.\nIngredients:\n2 salmon fillets");
    expect(r.link).toBe("https://www.example.com/miso-salmon");
    expect(r.text).toBe("Miso salmon\nFrom .\nIngredients:\n2 salmon fillets");
  });

  it("stops at full-width punctuation", () => {
    expect(extractLink("链接：https://www.example.com/a，快去看").link).toBe("https://www.example.com/a");
  });

  it("keeps brackets that belong to the link and drops ones that don't", () => {
    expect(extractLink("See https://en.wikipedia.org/wiki/Pho_(soup).").link).toBe("https://en.wikipedia.org/wiki/Pho_(soup)");
    expect(extractLink("(from https://www.example.com/pie)").link).toBe("https://www.example.com/pie");
  });

  it("returns the text unchanged when there is no link", () => {
    expect(extractLink("2 cups flour\n1 tsp salt")).toEqual({ link: "", text: "2 cups flour\n1 tsp salt" });
  });
});

describe("capitalizeTitle", () => {
  it("capitalizes each word but small joining words", () => {
    expect(capitalizeTitle("salmon with garlic butter")).toBe("Salmon with Garlic Butter");
    expect(capitalizeTitle("sweet and sour pork")).toBe("Sweet and Sour Pork");
    expect(capitalizeTitle("the best banana bread of the year")).toBe("The Best Banana Bread of the Year");
  });

  it("leaves words that already have capitals", () => {
    expect(capitalizeTitle("BBQ ribs from McDonald's")).toBe("BBQ Ribs from McDonald's");
    expect(capitalizeTitle("Mapo tofu")).toBe("Mapo Tofu");
  });

  it("keeps spacing, hyphens and non-English titles", () => {
    expect(capitalizeTitle("  beef stir-fry ")).toBe("  Beef Stir-fry ");
    expect(capitalizeTitle("(easy) jalapeño poppers")).toBe("(Easy) Jalapeño Poppers");
    expect(capitalizeTitle("番茄炒蛋")).toBe("番茄炒蛋");
  });
});
