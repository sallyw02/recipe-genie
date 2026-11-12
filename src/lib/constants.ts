export const CATEGORIES = [
  { value: "main", label: "Main" },
  { value: "side", label: "Side" },
  { value: "soup-salad", label: "Soup & Salad" },
  { value: "breakfast", label: "Breakfast" },
  { value: "baking", label: "Bakery & Bread" },
  { value: "dessert", label: "Dessert" },
  { value: "snack", label: "Snack" },
  { value: "drink", label: "Drink" },
  { value: "sauce", label: "Sauce & Condiment" },
] as const;

export type Category = (typeof CATEGORIES)[number]["value"];

export function categoryLabel(value: string | null | undefined): string {
  return CATEGORIES.find((c) => c.value === value)?.label ?? "Uncategorized";
}

export const SOURCE_TYPES = [
  { value: "manual", label: "My own" },
  { value: "web", label: "Website" },
  { value: "instagram", label: "Instagram" },
  { value: "rednote", label: "RedNote" },
  { value: "pdf", label: "PDF / cookbook" },
  { value: "video", label: "YouTube / TikTok" },
  { value: "other", label: "Other" },
] as const;

export function sourceLabel(value: string | null | undefined): string {
  return SOURCE_TYPES.find((s) => s.value === value)?.label ?? "Other";
}

// The saved link, only when it is a web address, so a stored "javascript:" value never becomes a link.
export function sourceLink(url: string | null | undefined): string {
  return url && /^https?:\/\//i.test(url.trim()) ? url.trim() : "";
}

// The Source to show after the link changes. It follows the link only while Source is still
// the default or was guessed from the old link, so a Source picked by hand is kept.
export function sourceTypeForLink(current: string, oldUrl: string, newUrl: string): string {
  const guess = guessSourceType(newUrl.trim());
  const followsLink = current === "manual" || current === guessSourceType(oldUrl.trim());
  return followsLink && guess !== "manual" ? guess : current;
}

export function guessSourceType(url: string): string {
  let host = "";
  try {
    host = new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "manual";
  }
  if (host.endsWith("instagram.com")) return "instagram";
  if (host.endsWith("xiaohongshu.com") || host.endsWith("xhslink.com")) return "rednote";
  if (/(youtube\.com|youtu\.be|tiktok\.com|douyin\.com|bilibili\.com)$/.test(host)) return "video";
  if (url.toLowerCase().endsWith(".pdf")) return "pdf";
  return "web";
}

// Shown whenever a website can't be used, so the person knows to paste the recipe instead.
export const PASTE_INSTEAD = "Copy the recipe's text and paste it into the copied text box.";

// Sites that block automatic imports, so the form asks for the copied text before trying.
export function siteBlocksImport(url: string): boolean {
  const source = guessSourceType(url.trim());
  return source === "instagram" || source === "rednote";
}

export const MEAL_SLOTS = [
  { value: "breakfast", label: "Breakfast" },
  { value: "lunch", label: "Lunch" },
  { value: "dinner", label: "Dinner" },
  { value: "snack", label: "Snack / Baking" },
] as const;

export type MealSlot = (typeof MEAL_SLOTS)[number]["value"];

// The fixed Cuisine choices. db/migrations/0005_fixed_cuisines.sql repeats this list, so change both together.
export const CUISINES = [
  "American", "Chinese", "French", "Greek", "Indian", "Italian", "Japanese", "Korean",
  "Mediterranean", "Mexican", "Middle Eastern", "Spanish", "Thai", "Vietnamese", "Other",
] as const;

export type Cuisine = (typeof CUISINES)[number];

// The listed cuisine a value names, ignoring case and spaces, or "" when it names none.
export function cuisineOf(value: string): Cuisine | "" {
  const key = value.trim().toLowerCase();
  return CUISINES.find((c) => c.toLowerCase() === key) ?? "";
}

// The cuisine to save: a listed one, Other for anything else, or blank. Migration 0005 does the same.
export function cuisineToSave(value: string): Cuisine | "" {
  return value.trim() ? cuisineOf(value) || "Other" : "";
}

// IDs come from URLs and forms, and Postgres raises an error on anything outside its INTEGER range.
export function isRowId(n: number): boolean {
  return Number.isInteger(n) && n > 0 && n <= 2147483647;
}

// Imported numbers have no upper limit, so anything Postgres can't store becomes blank.
export function storableInt(n: number | null): number | null {
  return n !== null && isRowId(n) ? n : null;
}

// Postgres refuses text containing a NUL character.
export function cleanText(s: string): string {
  return s.replaceAll("\0", "");
}

// A "contains" pattern for LIKE. Postgres treats a backslash as an escape, so it's doubled
// to match a literal backslash. % and _ stay wildcards.
export function likePattern(term: string): string {
  return `%${cleanText(term).replaceAll("\\", "\\\\")}%`;
}
