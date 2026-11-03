// Staples are ingredients you always have at home. A staple covers a recipe
// ingredient when it's the same thing, a more specific kind of it ("light soy
// sauce" covers "soy sauce"), or something you've told the app it covers
// ("salt" also covers "sea salt"). Nothing else is guessed: having only
// "soy sauce" doesn't cover "dark soy sauce".

import { normalizeName, parseIngredientLine } from "./ingredients";

export interface Staple {
  id: number;
  name: string;
  low: boolean;
  // Other ingredient names this staple stands in for, learned or preset.
  covers: string[];
}

// Turns typed input like "Salt, light soy sauce\nolive oil" into normalized names.
export function parseStapleNames(text: string): string[] {
  const names = text
    .split(/[,，、\n]/)
    .map((s) => normalizeName(parseIngredientLine(s).name))
    .filter((n) => n && n.length <= 60);
  return [...new Set(names)];
}

// Chinese pantry names that mean the same thing as an English one, for matching only.
const SAME_AS: Record<string, string> = {
  生抽: "light soy sauce",
  老抽: "dark soy sauce",
  酱油: "soy sauce",
  盐: "salt",
  糖: "sugar",
  白糖: "sugar",
  蚝油: "oyster sauce",
  香油: "sesame oil",
  麻油: "sesame oil",
  料酒: "shaoxing wine",
  黄酒: "shaoxing wine",
  "shaoxing rice wine": "shaoxing wine",
  "cooking wine": "shaoxing wine",
};

export function matchKey(name: string): string {
  return SAME_AS[name] ?? name;
}

// Common pairings added to a staple when it's created, so you aren't asked about them.
// Removable per staple on the Profile page.
const PRESET_COVERS: Record<string, string[]> = {
  salt: ["sea salt", "kosher salt", "fine salt", "table salt", "coarse salt", "flaky salt", "flaky sea salt", "sea salt flakes", "iodized salt"],
  "black pepper": ["ground black pepper", "cracked black pepper", "black peppercorns"],
  sugar: ["white sugar", "granulated sugar", "caster sugar", "superfine sugar"],
  "all-purpose flour": ["plain flour"],
  cornstarch: ["corn starch", "cornflour"],
  "vegetable oil": ["neutral oil", "cooking oil", "canola oil"],
  "canola oil": ["neutral oil", "cooking oil", "vegetable oil"],
  "olive oil": ["extra virgin olive oil", "extra-virgin olive oil"],
  "baking soda": ["bicarbonate of soda", "bicarb soda"],
  vanilla: ["vanilla extract", "pure vanilla extract"],
  "vanilla extract": ["vanilla", "pure vanilla extract"],
  "chili flake": ["red pepper flakes", "crushed red pepper", "red chili flakes"],
  garlic: ["garlic cloves", "minced garlic"],
};

export function presetCovers(stapleName: string): string[] {
  return (PRESET_COVERS[matchKey(stapleName)] ?? []).map(normalizeName);
}

// Stocked staples (not running low), keyed by name, with what each one covers.
export type StapleIndex = Map<string, Set<string>>;

export function stockedIndex(staples: Staple[]): StapleIndex {
  return new Map(staples.filter((s) => !s.low).map((s) => [s.name, new Set(s.covers.map(matchKey))]));
}

// Returns the stocked staple that covers this ingredient, or null.
export function matchStaple(name: string, index: StapleIndex): string | null {
  const want = matchKey(name);
  for (const [staple, covers] of index) {
    const have = matchKey(staple);
    if (have === want || have.endsWith(" " + want) || covers.has(want)) return staple;
  }
  return null;
}

// A staple that might cover this ingredient but hasn't been confirmed: the staple's
// words appear inside the ingredient's ("salt" in "sea salt", "flour" in "bread flour").
// Used to ask once whether they count as the same thing.
export function nearStaple(name: string, index: StapleIndex): string | null {
  if (matchStaple(name, index)) return null;
  const want = ` ${matchKey(name)} `;
  for (const staple of index.keys()) {
    if (want.includes(` ${matchKey(staple)} `)) return staple;
  }
  return null;
}

interface ListItem {
  name: string;
  checked: boolean;
  keep?: boolean;
  have?: boolean;
}

// An item folds into "Probably have already" when you said you have it for this list,
// or a stocked staple covers it and you didn't ask for it anyway. Ticked items stay put.
export function isFoldedStaple(item: ListItem, index: StapleIndex): boolean {
  if (item.checked) return false;
  if (item.have) return true;
  return !item.keep && matchStaple(item.name, index) !== null;
}

export const SUGGESTED_STAPLES = [
  "salt", "black pepper", "olive oil", "vegetable oil", "sesame oil", "soy sauce", "light soy sauce",
  "dark soy sauce", "oyster sauce", "fish sauce", "rice vinegar", "white vinegar", "sugar", "brown sugar",
  "honey", "all-purpose flour", "cornstarch", "baking soda", "baking powder", "vanilla", "garlic powder",
  "onion powder", "paprika", "cumin", "cinnamon", "chili flake", "dried oregano", "shaoxing wine",
];
