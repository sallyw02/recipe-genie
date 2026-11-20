// Recipe emoji: the food emoji shown on a recipe card when there's no photo. A person picks up to
// MAX_EMOJI from the grid, or saving picks them from the title with the rules below. No AI involved.

import type { Category } from "./constants";

export const MAX_EMOJI = 5;
export const NO_TYPE_EMOJI = "🍽️";

// Used when nothing in the title matches. Keyed by the Type's value in CATEGORIES.
export const TYPE_EMOJI: Record<Category, string> = {
  main: "🥘",
  carbs: "🍚",
  side: "🥗",
  "soup-salad": "🥣",
  breakfast: "🍳",
  baking: "🍞",
  dessert: "🍰",
  snack: "🍿",
  drink: "🥤",
  sauce: "🫙",
};

// Two- and three-word names checked before single words, so "crab cake" isn't crab plus cake.
// An empty value uses up the words and adds nothing, as in "black pepper" or "stir fry".
const PHRASES: Record<string, string> = {
  "hot dog": "🌭",
  "corn dog": "🌭",
  "ice cream": "🍦",
  "soft serve": "🍦",
  "shaved ice": "🍧",
  "peanut butter": "🥜",
  "sweet potato": "🍠",
  "crab cake": "🦀",
  "fish cake": "🍥",
  "rice cake": "🍘",
  "rice ball": "🍙",
  "fried rice": "🍚",
  "rice noodle": "🍜",
  "noodle soup": "🍜",
  "pad thai": "🍜",
  "pineapple bun": "🍞",
  "french toast": "🍞",
  "french fries": "🍟",
  "buffalo wing": "🍗",
  "chicken wing": "🍗",
  "chicken nugget": "🍗",
  "pork belly": "🥓",
  "bok choy": "🥬",
  "napa cabbage": "🥬",
  "bell pepper": "🫑",
  "chili pepper": "🌶️",
  "chili oil": "🌶️",
  "chili crisp": "🌶️",
  "green bean": "🫛",
  "snow pea": "🫛",
  "bean sprout": "🌱",
  "spring onion": "🧅",
  "green onion": "🧅",
  "sea bass": "🐟",
  "coconut milk": "🥥",
  "cream cheese": "🧀",
  "hot pot": "🫕",
  "bubble tea": "🧋",
  "milk tea": "🧋",
  "fortune cookie": "🥠",
  "egg tart": "🥧",
  "spring roll": "🥟",
  "egg roll": "🥟",
  "pot sticker": "🥟",
  "soup dumpling": "🥟",
  "birthday cake": "🎂",
  "salt and pepper": "",
  "black pepper": "",
  "star anise": "",
  "fish sauce": "",
  "oyster sauce": "",
  "soy sauce": "",
  "stir fry": "",
  "stir fried": "",
  "stir fries": "",
};

// Single words, grouped the way the grid shows them. A few foods without their own emoji use a
// close cousin, like celery and spinach as leafy greens. Words not listed, like tofu, are skipped.
const WORDS: Record<string, string> = {
  // Vegetables
  garlic: "🧄", onion: "🧅", shallot: "🧅", leek: "🧅", scallion: "🧅", ginger: "🫚",
  chili: "🌶️", chilli: "🌶️", jalapeno: "🌶️", pepper: "🫑", capsicum: "🫑",
  tomato: "🍅", potato: "🥔", carrot: "🥕", corn: "🌽", broccoli: "🥦",
  cabbage: "🥬", lettuce: "🥬", spinach: "🥬", kale: "🥬", celery: "🥬", choy: "🥬",
  cucumber: "🥒", zucchini: "🥒", courgette: "🥒", eggplant: "🍆", aubergine: "🍆",
  mushroom: "🍄", avocado: "🥑", olive: "🫒", pea: "🫛", bean: "🫘", chickpea: "🫘", lentil: "🫘",
  peanut: "🥜", nut: "🥜", almond: "🥜", walnut: "🥜", cashew: "🥜", chestnut: "🌰", coconut: "🥥",
  // Fruit
  apple: "🍎", pear: "🍐", peach: "🍑", cherry: "🍒", strawberry: "🍓", berry: "🍓", blueberry: "🫐",
  grape: "🍇", melon: "🍈", watermelon: "🍉", orange: "🍊", mandarin: "🍊", tangerine: "🍊",
  lemon: "🍋", lime: "🍋", banana: "🍌", pineapple: "🍍", mango: "🥭", kiwi: "🥝",
  // Dairy, eggs and pantry
  egg: "🥚", cheese: "🧀", butter: "🧈", milk: "🥛", honey: "🍯", chocolate: "🍫", cocoa: "🍫", salt: "🧂",
  // Meat
  chicken: "🍗", wing: "🍗", drumstick: "🍗", turkey: "🦃", duck: "🦆",
  beef: "🥩", steak: "🥩", brisket: "🥩", pork: "🐖", bacon: "🥓", ham: "🍖", rib: "🍖", meat: "🍖", meatball: "🍖",
  sausage: "🌭", lamb: "🐑", mutton: "🐑",
  // Seafood
  fish: "🐟", salmon: "🐟", cod: "🐟", tuna: "🐟", trout: "🐟", tilapia: "🐟", mackerel: "🐟", bass: "🐟",
  shrimp: "🦐", prawn: "🦐", crab: "🦀", lobster: "🦞", squid: "🦑", calamari: "🦑", octopus: "🐙",
  oyster: "🦪", clam: "🦪", mussel: "🦪", scallop: "🦪",
  // Rice, noodles and bread
  rice: "🍚", noodle: "🍜", ramen: "🍜", udon: "🍜", soba: "🍜", pho: "🍜",
  pasta: "🍝", spaghetti: "🍝", linguine: "🍝", fettuccine: "🍝", penne: "🍝", macaroni: "🍝", lasagna: "🍝", lasagne: "🍝",
  bread: "🍞", toast: "🍞", loaf: "🍞", baguette: "🥖", croissant: "🥐", bagel: "🥯", pretzel: "🥨",
  flatbread: "🫓", naan: "🫓", pita: "🫓", tortilla: "🫓", pancake: "🥞", waffle: "🧇",
  // Dishes
  soup: "🍲", stew: "🍲", chowder: "🍲", broth: "🍲", curry: "🍛", salad: "🥗",
  sandwich: "🥪", burger: "🍔", hamburger: "🍔", pizza: "🍕", fries: "🍟",
  taco: "🌮", burrito: "🌯", wrap: "🌯", tamale: "🫔", falafel: "🧆", kebab: "🥙", gyro: "🥙", shawarma: "🥙",
  dumpling: "🥟", gyoza: "🥟", wonton: "🥟", bao: "🥟", sushi: "🍣", sashimi: "🍣", onigiri: "🍙", bento: "🍱",
  skewer: "🍢", yakitori: "🍢", oden: "🍢", paella: "🥘", casserole: "🥘", fondue: "🫕", hotpot: "🫕",
  porridge: "🥣", congee: "🥣", oatmeal: "🥣", oat: "🥣", granola: "🥣", cereal: "🥣", popcorn: "🍿",
  // Sweets
  cake: "🍰", cheesecake: "🍰", cupcake: "🧁", muffin: "🧁", pie: "🥧", tart: "🥧", quiche: "🥧",
  cookie: "🍪", biscuit: "🍪", brownie: "🍫", donut: "🍩", doughnut: "🍩",
  pudding: "🍮", custard: "🍮", flan: "🍮", candy: "🍬", lollipop: "🍭", mochi: "🍡", dango: "🍡", mooncake: "🥮",
  gelato: "🍨", sorbet: "🍧",
  // Drinks
  tea: "🍵", matcha: "🍵", coffee: "☕", latte: "☕", smoothie: "🥤", juice: "🧃", boba: "🧋",
  beer: "🍺", wine: "🍷", cocktail: "🍸", sake: "🍶",
};

// Every emoji the grid offers, in the order of the lists above. Saving accepts only these.
export const PICKER_EMOJI: string[] = [
  ...new Set([...Object.values(WORDS), ...Object.values(PHRASES), ...Object.values(TYPE_EMOJI), NO_TYPE_EMOJI].filter(Boolean)),
];
const ALLOWED = new Set(PICKER_EMOJI);

// Lowercase words with accents, apostrophes and punctuation removed: "Grandma's Jalapeño" → grandmas, jalapeno.
function words(title: string): string[] {
  return title
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .split(/[^a-z]+/)
    .filter(Boolean);
}

// The word as written first, so "asparagus" and "fries" stay as they are, then common plural endings.
function forms(word: string): string[] {
  const out = [word];
  if (word.endsWith("ies")) out.push(`${word.slice(0, -3)}y`);
  if (word.endsWith("es")) out.push(word.slice(0, -2));
  if (word.endsWith("s")) out.push(word.slice(0, -1));
  return out;
}

function lookUp(list: Record<string, string>, head: string, last: string): string | undefined {
  for (const f of forms(last)) {
    const key = head ? `${head} ${f}` : f;
    if (key in list) return list[key];
  }
  return undefined;
}

// Up to MAX_EMOJI emoji for a title, in the order their words appear, each emoji once.
// Phrases are checked before single words. With no match, the Type's emoji, else NO_TYPE_EMOJI.
export function autoEmoji(title: string, category = ""): string[] {
  const w = words(title);
  const found: string[] = [];
  for (let i = 0; i < w.length; ) {
    let matched = false;
    for (const len of [3, 2]) {
      if (i + len > w.length) continue;
      const hit = lookUp(PHRASES, w.slice(i, i + len - 1).join(" "), w[i + len - 1]);
      if (hit !== undefined) {
        if (hit) found.push(hit);
        i += len;
        matched = true;
        break;
      }
    }
    if (matched) continue;
    const hit = lookUp(WORDS, "", w[i]);
    if (hit) found.push(hit);
    i += 1;
  }
  const unique = [...new Set(found)].slice(0, MAX_EMOJI);
  return unique.length ? unique : [TYPE_EMOJI[category as Category] ?? NO_TYPE_EMOJI];
}

// The picked emoji from a space-separated form value: only grid emoji, each once, at most MAX_EMOJI.
export function cleanEmojiPicks(value: string): string[] {
  return [...new Set(value.split(/\s+/).filter((e) => ALLOWED.has(e)))].slice(0, MAX_EMOJI);
}

// What saving stores: the picked emoji, or with none picked, the ones from the title and Type.
export function emojiToSave(picked: string, title: string, category = ""): string[] {
  const picks = cleanEmojiPicks(picked);
  return picks.length ? picks : autoEmoji(title, category);
}

// Saved emoji are stored as one space-separated string.
export function emojiList(saved: string | null | undefined): string[] {
  return saved ? saved.split(" ").filter(Boolean) : [];
}
