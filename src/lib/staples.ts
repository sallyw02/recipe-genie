// Staples are shelf-stable pantry items most kitchens already have. Shopping items
// that match one fold into a "Probably have already" section at the bottom of the
// preview and the saved list, where "Add back" puts one back on that list only.
// The list is the same for everyone. Fresh things that run out every week, like
// eggs, milk, butter, garlic, ginger and onions, are left off on purpose so they
// aren't forgotten.

import { normalizeName } from "./ingredients";

const STAPLE_NAMES = [
  // Salt and pepper
  "salt", "sea salt", "kosher salt", "fine salt", "table salt", "coarse salt", "flaky salt", "flaky sea salt",
  "sea salt flakes", "iodized salt", "pepper", "black pepper", "ground black pepper", "cracked black pepper",
  "black peppercorns", "white pepper", "ground white pepper",
  "盐", "黑胡椒", "黑胡椒粒", "黑胡椒碎", "胡椒粉", "白胡椒粉",
  // Sugar and sweeteners
  "sugar", "white sugar", "granulated sugar", "caster sugar", "superfine sugar", "brown sugar", "honey",
  "糖", "白糖", "冰糖", "红糖", "蜂蜜",
  // Flour, starch and leaveners
  "flour", "all-purpose flour", "plain flour", "cornstarch", "corn starch", "cornflour", "baking soda",
  "bicarbonate of soda", "baking powder",
  "淀粉", "玉米淀粉",
  // Oils
  "olive oil", "extra virgin olive oil", "extra-virgin olive oil", "vegetable oil", "canola oil", "neutral oil",
  "cooking oil", "sesame oil",
  "食用油", "油", "香油", "麻油",
  // Sauces, vinegars and cooking wine
  "soy sauce", "light soy sauce", "dark soy sauce", "oyster sauce", "fish sauce", "rice vinegar", "white vinegar",
  "shaoxing wine", "shaoxing rice wine", "cooking wine",
  "生抽", "老抽", "酱油", "蚝油", "醋", "白醋", "米醋", "料酒", "黄酒", "鸡精",
  // Dried spices
  "vanilla", "vanilla extract", "pure vanilla extract", "garlic powder", "onion powder", "paprika", "cumin",
  "ground cumin", "cinnamon", "ground cinnamon", "chili flakes", "red pepper flakes", "crushed red pepper",
  "dried oregano",
  // Water
  "water", "cold water", "warm water", "hot water", "boiling water",
  "水", "清水", "温水", "凉水", "开水",
];

// Shopping item names are stored normalized ("chili flakes" becomes "chili flake"),
// so the list is normalized the same way before matching.
const STAPLES = new Set(STAPLE_NAMES.map(normalizeName));

export function isStaple(name: string): boolean {
  return STAPLES.has(normalizeName(name));
}

interface ListItem {
  name: string;
  checked: boolean;
  keep?: boolean;
  have?: boolean;
}

// An item folds into "Probably have already" when you said you have it for this list,
// or it's a staple you didn't add back. Ticked items stay put.
export function isFolded(item: ListItem): boolean {
  if (item.checked) return false;
  if (item.have) return true;
  return !item.keep && isStaple(item.name);
}
