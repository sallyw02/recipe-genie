import { describe, expect, it } from "vitest";
import { MAX_AI_CHARS } from "./recipe-ai";
import {
  draftAsOrganized,
  draftForStorage,
  durationMinutes,
  extractRecipeFromHtml,
  mapCategory,
  pageText,
  websiteTextForAi,
} from "./recipe-import";

const page = (json: unknown) =>
  `<html><head><script type="application/ld+json">${JSON.stringify(json)}</script></head></html>`;

describe("extractRecipeFromHtml", () => {
  it("reads a Recipe nested in @graph with sectioned steps", () => {
    const { draft, method } = extractRecipeFromHtml(
      page({
        "@context": "https://schema.org",
        "@graph": [
          { "@type": "WebPage", name: "Page" },
          {
            "@type": ["Recipe"],
            name: "Banana Bread &amp; Walnuts",
            image: [{ "@type": "ImageObject", url: "https://x.test/b.jpg" }],
            recipeYield: ["8", "8 slices"],
            prepTime: "PT15M",
            cookTime: "PT1H5M",
            recipeCategory: "Bread",
            recipeCuisine: ["American"],
            keywords: "banana, quick bread",
            recipeIngredient: ["3 ripe bananas", "1 &frac12; cups flour"],
            recipeInstructions: [
              { "@type": "HowToSection", name: "Batter", itemListElement: [{ "@type": "HowToStep", text: "Mash <b>bananas</b>." }] },
              { "@type": "HowToStep", text: "Bake." },
            ],
          },
        ],
      }),
    );
    expect(method).toBe("structured");
    expect(draft).toMatchObject({
      title: "Banana Bread & Walnuts",
      imageUrl: "https://x.test/b.jpg",
      servings: 8,
      prepMinutes: 15,
      cookMinutes: 65,
      cuisine: "American",
      category: "baking",
      tags: ["banana", "quick bread"],
      ingredients: ["3 ripe bananas", "1 ½ cups flour"],
      instructions: ["## Batter", "Mash bananas .", "Bake."],
    });
  });

  it("falls back to a caption in og:description", () => {
    const html = `<meta property="og:title" content="Easy noodles"><meta property="og:description" content="So good!\\nIngredients:\\n200g noodles\\n2 tbsp soy sauce\\nMethod:\\n1. Boil noodles\\n2. Toss with sauce">`;
    const { draft, method } = extractRecipeFromHtml(html);
    expect(method).toBe("description");
    expect(draft.title).toBe("Easy noodles");
    expect(draft.ingredients).toEqual(["200g noodles", "2 tbsp soy sauce"]);
    expect(draft.instructions).toEqual(["Boil noodles", "Toss with sauce"]);
  });

  it("reads JSON-LD that has raw line breaks inside strings", () => {
    const html = `<script type="application/ld+json">{"@type": "Recipe", "name": "Buckwheat Pancakes",
      "description": "Light and fluffy.\nNot too sweet.",
      "recipeIngredient": ["1 cup buckwheat flour", "1 large egg"],
      "recipeInstructions": "Whisk everything.\nCook on a hot skillet."}</script>`;
    const { draft, method } = extractRecipeFromHtml(html);
    expect(method).toBe("structured");
    expect(draft.ingredients).toEqual(["1 cup buckwheat flour", "1 large egg"]);
    expect(draft.instructions).toEqual(["Whisk everything.", "Cook on a hot skillet."]);
  });

  it("reports when nothing is found", () => {
    expect(extractRecipeFromHtml("<html><title>Hi</title></html>").method).toBe("none");
  });
});

describe("durationMinutes", () => {
  it("parses ISO durations", () => {
    expect(durationMinutes("PT1H30M")).toBe(90);
    expect(durationMinutes("P0DT0H20M")).toBe(20);
    expect(durationMinutes("bogus")).toBeNull();
  });
});

describe("draftForStorage", () => {
  const { draft } = extractRecipeFromHtml(
    page({
      "@type": "Recipe",
      name: "So\u0000up",
      recipeYield: "3000000000",
      prepTime: "PT10M",
      recipeIngredient: ["1 cup bro\u0000th"],
      recipeInstructions: ["Sti\u0000r"],
    }),
  );

  it("blanks numbers Postgres can't store and keeps the rest", () => {
    const stored = draftForStorage(draft);
    expect(stored.servings).toBeNull();
    expect(stored.prepMinutes).toBe(10);
  });

  it("removes NUL characters from every text field", () => {
    const stored = draftForStorage(draft);
    expect(stored.title).toBe("Soup");
    expect(stored.ingredients).toEqual(["1 cup broth"]);
    expect(stored.instructions).toEqual(["Stir"]);
  });
});

describe("pageText", () => {
  it("keeps the recipe's words and drops scripts, styles, menus and tags", () => {
    const html = `<html><head><title>Pie &amp; mash</title><style>p{color:red}</style></head>
      <body><header><nav><a>Home</a><a>Recipes</a></nav></header><script>track()</script><h1>Apple pie</h1><p>2 cups   flour</p><ul><li>3 apples</li></ul><aside>Popular posts</aside><footer>© Example</footer></body></html>`;
    expect(pageText(html)).toBe("Pie & mash\nApple pie\n2 cups flour\n3 apples");
  });
});

describe("websiteTextForAi", () => {
  it("sends the site's recipe data with its details when there is some", () => {
    const html = page({
      "@type": "Recipe",
      name: "Banana bread",
      recipeIngredient: ["3 bananas", "2 cups flour"],
      recipeInstructions: ["Mash the bananas", "Bake for 1 hour"],
      recipeYield: "8",
      recipeCuisine: "American",
      recipeCategory: "Bread",
    });
    const text = websiteTextForAi(html, extractRecipeFromHtml(html));
    expect(text).toBe(
      "Banana bread\n\nIngredients:\n3 bananas\n2 cups flour\n\nSteps:\nMash the bananas\nBake for 1 hour\n\n" +
        "Serves: 8\nCuisine: American\nType: Bakery & Bread",
    );
  });

  it("sends the page text, cut to the AI limit, when there is no recipe data", () => {
    const html = `<html><body><p>${"word ".repeat(10000)}</p></body></html>`;
    const text = websiteTextForAi(html, extractRecipeFromHtml(html));
    expect(text.startsWith("word word")).toBe(true);
    expect(text.length).toBe(MAX_AI_CHARS);
  });
});

describe("draftAsOrganized", () => {
  it("gives the rules' reading the AI's shape, keeping only a listed cuisine", () => {
    const html = page({
      "@type": "Recipe",
      name: "Pad thai",
      recipeIngredient: ["200 g rice noodles"],
      recipeInstructions: ["Soak the noodles"],
      recipeYield: "2",
      recipeCuisine: "thai",
      recipeCategory: "Main course",
    });
    expect(draftAsOrganized(extractRecipeFromHtml(html).draft)).toEqual({
      title: "Pad thai",
      description: "",
      ingredients: ["200 g rice noodles"],
      steps: ["Soak the noodles"],
      notes: [],
      servings: 2,
      prepMinutes: null,
      cookMinutes: null,
      category: "main",
      cuisine: "Thai",
    });
  });
});

describe("mapCategory", () => {
  it("files rice, noodle, pasta and potato dishes under Carbs", () => {
    expect(mapCategory(["Kimchi fried rice"])).toBe("carbs");
    expect(mapCategory(["Main course", "Garlic noodles"])).toBe("carbs");
    expect(mapCategory(["Crispy roast potatoes"])).toBe("carbs");
  });

  it("keeps soups, salads and desserts ahead of Carbs, and matches whole words", () => {
    expect(mapCategory(["Chicken noodle soup"])).toBe("soup-salad");
    expect(mapCategory(["Rice pudding", "Dessert"])).toBe("dessert");
    expect(mapCategory(["Price-friendly dinner"])).toBe("main");
  });
});
