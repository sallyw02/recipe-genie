import { describe, expect, it } from "vitest";
import { autoEmoji, cleanEmojiPicks, emojiList, emojiToSave, MAX_EMOJI, PICKER_EMOJI } from "./emoji";

const auto = (title: string, category = "") => autoEmoji(title, category).join("");

describe("autoEmoji", () => {
  it("adds every matched word in title order, ingredients and dish words alike", () => {
    expect(auto("Garlic beef mushroom")).toBe("🧄🥩🍄");
    expect(auto("Napa cabbage tofu shrimp stew")).toBe("🥬🦐🍲");
    expect(auto("Salmon with garlic butter")).toBe("🐟🧄🧈");
    expect(auto("Chocolate chip banana bread")).toBe("🍫🍌🍞");
  });

  it("checks phrases before single words", () => {
    expect(auto("Chicken noodle soup")).toBe("🍗🍜");
    expect(auto("Egg fried rice")).toBe("🥚🍚");
    expect(auto("Maryland crab cakes")).toBe("🦀");
    expect(auto("Peanut butter cookies")).toBe("🥜🍪");
    expect(auto("Hot dogs")).toBe("🌭");
    expect(auto("Pineapple buns")).toBe("🍞");
    expect(auto("Sweet potato and black bean tacos")).toBe("🍠🫘🌮");
  });

  it("lets a phrase use up its words without adding anything", () => {
    expect(auto("Salt and pepper shrimp")).toBe("🦐");
    expect(auto("Beef stir-fry")).toBe("🥩");
    expect(auto("Veggie stir fries")).toBe("🍽️");
  });

  it("skips words that aren't food and foods with no emoji", () => {
    expect(auto("Thai green curry")).toBe("🍛");
    expect(auto("Grandma's easy braised tofu", "main")).toBe("🥘");
  });

  it("handles plurals, accents and words that end in s anyway", () => {
    expect(auto("Tomatoes and berries")).toBe("🍅🍓");
    expect(auto("Stuffed jalapeños")).toBe("🌶️");
    expect(auto("Cheese fries")).toBe("🧀🍟");
  });

  it("shows each emoji once, keeping the first", () => {
    expect(auto("Beef steak")).toBe("🥩");
    expect(auto("Chicken wings")).toBe("🍗");
  });

  it(`keeps at most ${MAX_EMOJI}`, () => {
    expect(auto("Beef, potato, carrot, onion, celery and tomato stew")).toBe("🥩🥔🥕🧅🥬");
  });

  it("falls back to the Type, then to a plate", () => {
    expect(auto("Mapo tofu", "main")).toBe("🥘");
    expect(auto("Mapo tofu", "dessert")).toBe("🍰");
    expect(auto("Grandma's special")).toBe("🍽️");
    expect(auto("番茄炒蛋")).toBe("🍽️");
  });

  it("only ever returns emoji the grid offers", () => {
    for (const title of ["Garlic beef mushroom", "Hot dogs", "Mapo tofu", ""]) {
      for (const e of autoEmoji(title, "snack")) expect(PICKER_EMOJI).toContain(e);
    }
  });
});

describe("cleanEmojiPicks", () => {
  it("keeps grid emoji in order, each once, up to the limit", () => {
    expect(cleanEmojiPicks("🥬 🦐 🥬")).toEqual(["🥬", "🦐"]);
    expect(cleanEmojiPicks("🧄 🥩 🍄 🥔 🥕 🧅")).toHaveLength(MAX_EMOJI);
  });

  it("drops anything that isn't on the grid", () => {
    expect(cleanEmojiPicks("🚗 hello 🍄 <b>")).toEqual(["🍄"]);
    expect(cleanEmojiPicks("")).toEqual([]);
  });
});

describe("emojiToSave", () => {
  it("uses the picks, or the title's emoji when none are left after cleaning", () => {
    expect(emojiToSave("🥕", "Garlic beef")).toEqual(["🥕"]);
    expect(emojiToSave("🚗", "Garlic beef")).toEqual(["🧄", "🥩"]);
    expect(emojiToSave("", "Mapo tofu", "dessert")).toEqual(["🍰"]);
  });
});

describe("emojiList", () => {
  it("splits a saved value and treats empty as none", () => {
    expect(emojiList("🧄 🥩")).toEqual(["🧄", "🥩"]);
    expect(emojiList("")).toEqual([]);
    expect(emojiList(null)).toEqual([]);
  });
});
