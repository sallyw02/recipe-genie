// Parsing ingredient lines ("2 1/2 cups flour, sifted") into structured data,
// and aggregating many ingredients into a shopping list with unit conversion.

export type Dimension = "volume" | "mass" | "count";
type System = "us" | "metric";

interface UnitDef {
  canonical: string;
  dim: Dimension;
  // Multiplier to the dimension's base unit (ml for volume, g for mass).
  toBase?: number;
  system?: System;
}

const VOLUME: Record<string, [string[], number, System]> = {
  tsp: [["tsp", "tsps", "teaspoon", "teaspoons", "t", "茶匙", "小勺", "小匙"], 4.92892, "us"],
  tbsp: [["tbsp", "tbsps", "tbs", "tablespoon", "tablespoons", "T", "汤匙", "大勺", "大匙"], 14.7868, "us"],
  cup: [["cup", "cups", "c", "杯"], 236.588, "us"],
  "fl oz": [["fl oz", "fl. oz", "fluid ounce", "fluid ounces"], 29.5735, "us"],
  pint: [["pint", "pints", "pt"], 473.176, "us"],
  quart: [["quart", "quarts", "qt"], 946.353, "us"],
  gallon: [["gallon", "gallons", "gal"], 3785.41, "us"],
  ml: [["ml", "mls", "milliliter", "milliliters", "millilitre", "millilitres", "毫升"], 1, "metric"],
  l: [["l", "liter", "liters", "litre", "litres", "升"], 1000, "metric"],
};

const MASS: Record<string, [string[], number, System]> = {
  mg: [["mg", "milligram", "milligrams"], 0.001, "metric"],
  g: [["g", "gr", "gram", "grams", "gramme", "grammes", "克"], 1, "metric"],
  kg: [["kg", "kgs", "kilogram", "kilograms", "千克", "公斤"], 1000, "metric"],
  oz: [["oz", "ounce", "ounces"], 28.3495, "us"],
  lb: [["lb", "lbs", "pound", "pounds"], 453.592, "us"],
  // Chinese market units.
  jin: [["斤"], 500, "metric"],
  liang: [["两"], 50, "metric"],
};

// Units that can't be converted to each other; they aggregate only with themselves.
const COUNT_UNITS: Record<string, string[]> = {
  clove: ["clove", "cloves", "瓣"],
  can: ["can", "cans", "tin", "tins", "罐"],
  slice: ["slice", "slices", "片"],
  bunch: ["bunch", "bunches", "把"],
  pinch: ["pinch", "pinches"],
  dash: ["dash", "dashes"],
  sprig: ["sprig", "sprigs"],
  stick: ["stick", "sticks"],
  package: ["package", "packages", "pkg", "packet", "packets", "pack", "packs", "包", "袋"],
  head: ["head", "heads"],
  handful: ["handful", "handfuls"],
  jar: ["jar", "jars"],
  bottle: ["bottle", "bottles", "瓶"],
  sheet: ["sheet", "sheets"],
  stalk: ["stalk", "stalks"],
  bag: ["bag", "bags"],
  box: ["box", "boxes", "盒"],
  piece: ["piece", "pieces", "pc", "pcs", "块"],
};

// Counters that just mean "each" (e.g. 鸡蛋 2个 → 2 eggs).
const EACH_WORDS = new Set(["个", "只", "颗", "根", "条", "粒", "枚"]);

const UNIT_ALIASES = new Map<string, UnitDef>();
for (const [canonical, [aliases, toBase, system]] of Object.entries(VOLUME)) {
  for (const a of aliases) UNIT_ALIASES.set(a, { canonical, dim: "volume", toBase, system });
}
for (const [canonical, [aliases, toBase, system]] of Object.entries(MASS)) {
  for (const a of aliases) UNIT_ALIASES.set(a, { canonical, dim: "mass", toBase, system });
}
for (const [canonical, aliases] of Object.entries(COUNT_UNITS)) {
  for (const a of aliases) UNIT_ALIASES.set(a, { canonical, dim: "count" });
}

function lookupUnit(token: string): UnitDef | undefined {
  const cleaned = token.replace(/\.$/, "");
  // "T" vs "t" is the one case-sensitive convention (tablespoon vs teaspoon).
  if (cleaned === "T" || cleaned === "t") return UNIT_ALIASES.get(cleaned);
  return UNIT_ALIASES.get(cleaned.toLowerCase());
}

const UNICODE_FRACTIONS: Record<string, string> = {
  "½": "1/2", "⅓": "1/3", "⅔": "2/3", "¼": "1/4", "¾": "3/4", "⅕": "1/5",
  "⅖": "2/5", "⅗": "3/5", "⅘": "4/5", "⅙": "1/6", "⅚": "5/6", "⅛": "1/8",
  "⅜": "3/8", "⅝": "5/8", "⅞": "7/8",
};

const NUM = String.raw`(?:\d+\s+\d+\/\d+|\d+\/\d+|\d*\.\d+|\d+)`;
const RANGE = String.raw`(${NUM})(?:\s*(?:-|–|—|~|to)\s*(${NUM}))?`;
const SIZE_WORDS = /^(large|medium|small|extra[- ]large|big|whole)\s+/i;
const TO_TASTE = /\b(to taste|as needed|for serving|for garnish|optional)\b|适量|少许|少量|若干/i;

export function parseNumber(s: string): number {
  s = s.trim();
  const mixed = s.match(/^(\d+)\s+(\d+)\/(\d+)$/);
  if (mixed) return Number(mixed[1]) + Number(mixed[2]) / Number(mixed[3]);
  const frac = s.match(/^(\d+)\/(\d+)$/);
  if (frac) return Number(frac[1]) / Number(frac[2]);
  return Number(s);
}

export interface ParsedIngredient {
  raw: string;
  quantity: number | null;
  unit: string | null;
  name: string;
  note: string | null;
}

function normalizeText(line: string): string {
  let s = line.trim();
  s = s.replace(/^[-*•·▢□◦‣–—]+\s*/, "");
  for (const [ch, rep] of Object.entries(UNICODE_FRACTIONS)) {
    // "1½" → "1 1/2"
    s = s.replace(new RegExp(`(\\d)${ch}`, "g"), `$1 ${rep}`).replaceAll(ch, rep);
  }
  s = s.replace(/⁄/g, "/").replace(/\s+/g, " ").trim();
  // "a pinch of salt" → "1 pinch of salt"
  s = s.replace(/^(a|an|one)\s+/i, "1 ");
  // Dual measurements: keep the first ("200g/7oz butter" → "200g butter").
  s = s.replace(/^([\d./ ]+\s*[a-zA-Z]+)\s*\/\s*[\d./]+\s*[a-zA-Z.]+/, "$1");
  return s;
}

// Tries to read a unit from the start of `rest`, preferring two-word units like "fl oz".
function takeUnit(rest: string): { unit: UnitDef | null; each: boolean; rest: string } {
  const twoWord = rest.match(/^([a-zA-Z.]+\s+[a-zA-Z.]+)\b\s*(.*)$/);
  if (twoWord) {
    const u = lookupUnit(twoWord[1]);
    if (u) return { unit: u, each: false, rest: twoWord[2] };
  }
  // Latin unit word, or a run of CJK characters (units glue onto names in Chinese).
  const word = rest.match(/^([a-zA-Z.]+)(?:\s+|$)(.*)$/) ?? rest.match(/^([^\sa-zA-Z\d]{1,2}?)(.*)$/);
  if (word) {
    if (EACH_WORDS.has(word[1])) return { unit: null, each: true, rest: word[2] };
    const u = lookupUnit(word[1]);
    if (u) return { unit: u, each: false, rest: word[2] };
  }
  // CJK two-character units like 毫升, 公斤, 汤匙.
  const cjk = rest.match(/^([^\sa-zA-Z\d]{2})(.*)$/);
  if (cjk) {
    const u = lookupUnit(cjk[1]);
    if (u) return { unit: u, each: false, rest: cjk[2] };
  }
  return { unit: null, each: false, rest };
}

function splitNameNote(text: string, notes: string[]): string {
  let name = text.trim().replace(/^of\s+/i, "");
  const comma = name.search(/[,，;；]/);
  if (comma !== -1) {
    notes.push(name.slice(comma + 1).trim());
    name = name.slice(0, comma).trim();
  }
  const size = name.match(SIZE_WORDS);
  if (size) {
    notes.unshift(size[1].toLowerCase());
    name = name.slice(size[0].length);
  }
  const taste = name.match(TO_TASTE);
  if (taste) {
    notes.push(taste[0]);
    name = name.replace(TO_TASTE, "").trim();
  }
  return name.replace(/(\s+[x×])?[\s:：]*$/i, "").trim();
}

export function parseIngredientLine(line: string): ParsedIngredient {
  const raw = line.trim();
  let s = normalizeText(raw);
  const notes: string[] = [];

  // Parenthetical notes: "1 (14 oz) can tomatoes" → note "14 oz".
  s = s
    .replace(/[(（]([^)）]*)[)）]/g, (_, inner: string) => {
      if (inner.trim()) notes.push(inner.trim());
      return " ";
    })
    .replace(/\s+/g, " ")
    .trim();

  let quantity: number | null = null;
  let unitDef: UnitDef | null = null;
  let name: string;

  const lead = s.match(new RegExp(`^${RANGE}\\s*(.*)$`));
  if (lead) {
    // For ranges ("2-3 cloves"), shop for the upper bound.
    quantity = parseNumber(lead[2] ?? lead[1]);
    const u = takeUnit(lead[3]);
    unitDef = u.unit;
    name = splitNameNote(u.rest, notes);
  } else {
    // Trailing quantity, common in Chinese recipes and captions: "面粉 200g", "鸡蛋2个".
    const trail = s.match(new RegExp(`^(.*?[^\\d\\s./])\\s*${RANGE}\\s*([^\\d\\s]{0,12})$`));
    const u = trail ? takeUnit(trail[4]) : null;
    if (trail && u && u.rest.trim() === "" && (u.unit || u.each || trail[4] === "")) {
      quantity = parseNumber(trail[3] ?? trail[2]);
      unitDef = u.unit;
      name = splitNameNote(trail[1], notes);
    } else {
      name = splitNameNote(s, notes);
    }
  }

  if (quantity !== null && !Number.isFinite(quantity)) quantity = null;

  return {
    raw,
    quantity,
    unit: unitDef?.canonical ?? null,
    name: name || raw,
    note: notes.filter(Boolean).join(", ") || null,
  };
}

// Names where "and" is part of a single ingredient, not two of them.
const COMBINED_NAMES = /^(half and half|half & half|sweet and sour|salt and vinegar|mac and cheese|surf and turf)\b/i;

// "Salt and pepper to taste" is two ingredients you buy (or already have) separately.
// Only lines without an amount are split, since "1 tsp salt and pepper" can't be divided.
export function splitCombined(p: ParsedIngredient): ParsedIngredient[] {
  if (p.quantity !== null || COMBINED_NAMES.test(p.name)) return [p];
  const m = p.name.match(/^(.+?)\s+(?:and|&)\s+(.+)$/i);
  if (!m) return [p];
  const parts = [m[1], m[2]].map((s) => s.trim());
  if (parts.some((s) => !s || s.split(/\s+/).length > 4)) return [p];
  return parts.map((name) => ({ ...p, name }));
}

export function parseIngredientBlock(text: string): ParsedIngredient[] {
  return text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !/^#+\s|^ingredients?:?$/i.test(l))
    .map(parseIngredientLine)
    .flatMap(splitCombined);
}

// ---------- Aggregation ----------

const PLURAL_EXCEPTIONS = new Set([
  "asparagus", "couscous", "hummus", "molasses", "swiss", "citrus", "bass",
  "grass", "hibiscus", "octopus", "lettuce", "cheese", "rice", "spice",
]);

export function normalizeName(name: string): string {
  let n = name.toLowerCase().replace(/\s+/g, " ").trim();
  n = n.replace(/^(fresh|freshly)\s+/, "");
  const words = n.split(" ");
  const last = words[words.length - 1];
  words[words.length - 1] = singularize(last);
  return words.join(" ");
}

function singularize(w: string): string {
  if (PLURAL_EXCEPTIONS.has(w) || w.length <= 3) return w;
  if (w.endsWith("ies")) return w.slice(0, -3) + "y";
  if (w.endsWith("oes")) return w.slice(0, -2);
  if (/(ches|shes|sses|xes)$/.test(w)) return w.slice(0, -2);
  if (w.endsWith("s") && !/(ss|us|is)$/.test(w)) return w.slice(0, -1);
  return w;
}

export interface AggregateInput {
  name: string;
  quantity: number | null;
  unit: string | null;
  // Multiplier for scaling a recipe to the planned servings.
  factor?: number;
  source?: string;
  sources?: string[];
}

export interface AggregatedItem {
  key: string;
  name: string;
  quantity: number | null;
  unit: string | null;
  display: string;
  aisle: Aisle;
  sources: string[];
}

function unitInfo(unit: string | null): UnitDef | null {
  if (!unit) return null;
  return lookupUnit(unit) ?? { canonical: unit, dim: "count" };
}

interface Bucket {
  key: string;
  name: string;
  dim: "volume" | "mass" | "count" | "each" | "none";
  unit: string | null;
  base: number;
  systems: Set<System>;
  sources: Set<string>;
}

export function aggregateIngredients(inputs: AggregateInput[]): AggregatedItem[] {
  const buckets = new Map<string, Bucket>();

  for (const input of inputs) {
    const norm = normalizeName(input.name);
    if (!norm) continue;
    const info = unitInfo(input.unit);
    const qty = input.quantity === null ? null : input.quantity * (input.factor ?? 1);

    let dim: Bucket["dim"];
    let unitKey: string | null = null;
    if (qty === null) dim = "none";
    else if (!info) dim = "each";
    else if (info.dim === "count") {
      dim = "count";
      unitKey = info.canonical;
    } else dim = info.dim;

    const key = `${norm}|${dim}|${unitKey ?? ""}`;
    let b = buckets.get(key);
    if (!b) {
      b = { key, name: norm, dim, unit: unitKey, base: 0, systems: new Set(), sources: new Set() };
      buckets.set(key, b);
    }
    if (qty !== null) {
      b.base += info?.toBase ? qty * info.toBase : qty;
      if (info?.system) b.systems.add(info.system);
    }
    if (input.source) b.sources.add(input.source);
    input.sources?.forEach((src) => b.sources.add(src));
  }

  // "Salt to taste" folds into "1 tsp salt" when both appear.
  for (const b of [...buckets.values()]) {
    if (b.dim !== "none") continue;
    const sibling = [...buckets.values()].find((o) => o !== b && o.name === b.name);
    if (sibling) {
      b.sources.forEach((s) => sibling.sources.add(s));
      buckets.delete(b.key);
    }
  }

  return [...buckets.values()]
    .map((b) => toItem(b))
    .sort((a, b) => AISLES.indexOf(a.aisle) - AISLES.indexOf(b.aisle) || a.name.localeCompare(b.name));
}

function toItem(b: Bucket): AggregatedItem {
  const metric = b.systems.size !== 1 || b.systems.has("metric");
  let quantity: number | null = null;
  let unit: string | null = b.unit;

  if (b.dim === "volume") [quantity, unit] = pickVolume(b.base, metric);
  else if (b.dim === "mass") [quantity, unit] = pickMass(b.base, metric);
  else if (b.dim !== "none") quantity = b.base;

  return {
    key: b.key,
    name: b.name,
    quantity,
    unit,
    display: formatQuantity(quantity, unit),
    // Canned and jarred goods live in the pantry aisle whatever they contain.
    aisle: b.unit && ["can", "jar", "bottle"].includes(b.unit) ? "Pantry" : classifyAisle(b.name),
    sources: [...b.sources],
  };
}

function pickVolume(ml: number, metric: boolean): [number, string] {
  if (metric) return ml >= 1000 ? [ml / 1000, "l"] : [ml, "ml"];
  if (ml >= 236.588 / 4 - 0.5) return [ml / 236.588, "cup"];
  if (ml >= 14.7868 - 0.01) return [ml / 14.7868, "tbsp"];
  return [ml / 4.92892, "tsp"];
}

function pickMass(g: number, metric: boolean): [number, string] {
  if (metric) return g >= 1000 ? [g / 1000, "kg"] : [g, "g"];
  return g >= 453.592 ? [g / 453.592, "lb"] : [g / 28.3495, "oz"];
}

const FRACTIONS: [number, string][] = [
  [0, ""], [1 / 8, "1/8"], [1 / 4, "1/4"], [1 / 3, "1/3"], [1 / 2, "1/2"],
  [2 / 3, "2/3"], [3 / 4, "3/4"], [1, ""],
];

export function formatAmount(n: number, unit: string | null): string {
  if (unit && ["g", "ml", "mg"].includes(unit)) return String(Math.round(n));
  if (unit && ["kg", "l"].includes(unit)) return String(Math.round(n * 100) / 100);
  if (n >= 10) return String(Math.round(n * 2) / 2);
  let whole = Math.floor(n);
  const rest = n - whole;
  let best = FRACTIONS[0];
  for (const f of FRACTIONS) if (Math.abs(f[0] - rest) < Math.abs(best[0] - rest)) best = f;
  if (best[0] === 1) whole += 1;
  if (!best[1]) return String(whole || (n > 0 ? "1/8" : 0));
  return whole ? `${whole} ${best[1]}` : best[1];
}

export function formatQuantity(quantity: number | null, unit: string | null): string {
  if (quantity === null) return "";
  const amount = formatAmount(quantity, unit);
  if (!unit) return amount;
  // Pluralize count units for readability ("2 cloves", "3 cans").
  const plural = quantity > 1 && COUNT_UNITS[unit] && !unit.endsWith("s") ? (unit.endsWith("ch") || unit.endsWith("x") ? "es" : "s") : "";
  return `${amount} ${unit}${plural}`;
}

// ---------- Aisles ----------

export const AISLES = [
  "Produce",
  "Meat & Seafood",
  "Dairy, Eggs & Tofu",
  "Bakery",
  "Pantry",
  "Spices & Seasonings",
  "Frozen",
  "Other",
] as const;
export type Aisle = (typeof AISLES)[number];

const AISLE_KEYWORDS: Record<Exclude<Aisle, "Other">, string[]> = {
  Produce: [
    "onion", "garlic", "ginger", "tomato", "potato", "carrot", "lettuce", "spinach", "bell pepper",
    "jalapeño", "jalapeno", "chili", "chilli", "lemon", "lime", "orange", "apple", "banana", "berry",
    "strawberry", "blueberry", "raspberry", "basil", "cilantro", "coriander", "parsley", "mint", "dill",
    "scallion", "green onion", "spring onion", "shallot", "leek", "mushroom", "cucumber", "zucchini",
    "courgette", "eggplant", "aubergine", "broccoli", "cauliflower", "cabbage", "bok choy", "celery",
    "avocado", "kale", "corn", "pea", "bean sprout", "squash", "pumpkin", "sweet potato", "pear",
    "peach", "mango", "pineapple", "grape", "herb", "thyme", "rosemary", "lemongrass", "radish",
    "beet", "arugula", "asparagus", "green bean", "fennel", "葱", "姜", "蒜", "番茄", "西红柿", "土豆",
    "胡萝卜", "青菜", "白菜", "香菜", "洋葱", "蘑菇", "黄瓜", "辣椒", "柠檬",
  ],
  "Meat & Seafood": [
    "chicken", "beef", "pork", "lamb", "bacon", "sausage", "turkey", "ham", "steak", "mince",
    "ground meat", "fish", "salmon", "shrimp", "prawn", "tuna", "cod", "scallop", "crab", "squid",
    "duck", "rib", "猪肉", "牛肉", "鸡", "虾", "鱼", "排骨", "五花肉",
  ],
  "Dairy, Eggs & Tofu": [
    "milk", "butter", "cheese", "cream", "yogurt", "yoghurt", "egg", "parmesan", "mozzarella",
    "ricotta", "mascarpone", "buttermilk", "sour cream", "crème fraîche", "tofu", "鸡蛋", "蛋",
    "牛奶", "黄油", "奶油", "豆腐", "芝士",
  ],
  Bakery: ["bread", "bun", "tortilla", "pita", "baguette", "brioche", "naan", "wrap", "dinner roll", "bread roll", "bagel", "croissant", "面包"],
  Pantry: [
    "oil", "vinegar", "sauce", "stock", "broth", "paste", "flour", "sugar", "rice", "pasta",
    "noodle", "spaghetti", "bean", "lentil", "chickpea", "baking soda", "baking powder", "yeast",
    "honey", "syrup", "oat", "nut", "almond", "walnut", "pecan", "cornstarch", "corn starch",
    "soy", "mirin", "sesame", "coconut milk", "peanut butter", "chocolate", "cocoa", "jam",
    "mustard", "ketchup", "mayonnaise", "mayo", "tomato paste", "canned", "chicken stock",
    "chicken broth", "beef stock", "beef broth", "vegetable stock", "breadcrumb", "panko",
    "gelatin", "raisin", "seed", "chia", "olive", "crushed tomato", "diced tomato", "tomato sauce", "coconut", "tahini", "gochujang", "miso", "fish sauce", "面粉", "糖", "米", "面", "酱油", "生抽", "老抽", "醋", "油", "淀粉", "蚝油",
  ],
  "Spices & Seasonings": [
    "salt", "pepper", "black pepper", "white pepper", "cumin", "paprika", "cinnamon", "oregano",
    "nutmeg", "turmeric", "chili flake", "chili powder", "garlic powder", "onion powder",
    "five spice", "star anise", "bay leaf", "vanilla", "clove", "cardamom", "curry powder",
    "seasoning", "msg", "masala", "garam masala", "chili oil", "盐", "胡椒", "花椒", "八角", "桂皮", "五香粉", "鸡精",
  ],
  Frozen: ["frozen", "ice cream", "puff pastry"],
};

// Longest keyword match wins, so "chicken stock" beats "chicken" and "garlic powder" beats "garlic".
export function classifyAisle(name: string): Aisle {
  const n = name.toLowerCase();
  let best: Aisle = "Other";
  let bestLen = 0;
  for (const [aisle, words] of Object.entries(AISLE_KEYWORDS) as [Aisle, string[]][]) {
    for (const w of words) {
      const isCjk = /[^\x00-\x7F]/.test(w);
      const hit = isCjk ? n.includes(w) : new RegExp(`(^|[^a-z])${w}`).test(n);
      if (hit && w.length > bestLen) {
        best = aisle;
        bestLen = w.length;
      }
    }
  }
  return best;
}
