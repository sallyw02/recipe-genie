// Splits free text (an Instagram or RedNote caption, a copied blog post, notes)
// into a title, ingredient lines and steps using section headings. No AI involved.

export interface SplitRecipe {
  title: string;
  ingredients: string[];
  steps: string[];
  notes: string[];
}

const INGREDIENT_HEADINGS = /^(ingredients?|you(?:'ll)? need|what you need|shopping list)(?![a-z])/i;
const STEP_HEADINGS = /^(instructions?|method|directions?|steps?|how to make( it)?|preparation)(?![a-z])/i;
const NOTE_HEADINGS = /^(notes?|tips?)(?![a-z])/i;

const DECORATION = /^[\s#*•·▪️🔸🔹➡️👉✅✔️📝🛒🥘🍳👩‍🍳-]+|[\s:：*#]+$/gu;

function clean(line: string): string {
  return line.replace(DECORATION, "").trim();
}

// A step number: "1", "①", or a keycap emoji like "1️⃣" (digit, optional U+FE0F, then U+20E3).
const STEP_NUMBER = String.raw`(\d+(?:\uFE0F?\u20E3)?|[①-⑳])`;

// Step lines often start with "1.", "Step 2:", "①", "1）", "1️⃣".
function stripStepNumber(line: string): string {
  return line.replace(new RegExp(String.raw`^(step\s*)?${STEP_NUMBER}\s*[.):：、）]?\s*`, "i"), "").trim();
}

function looksLikeHashtags(line: string): boolean {
  return /^(#\S+\s*)+$/.test(line.trim());
}

export function splitRecipeText(text: string): SplitRecipe {
  const lines = text.split(/\r?\n/).map((l) => l.trim());
  const out: SplitRecipe = { title: "", ingredients: [], steps: [], notes: [] };
  let section: "intro" | "ingredients" | "steps" | "notes" = "intro";
  const intro: string[] = [];

  for (const line of lines) {
    if (!line || looksLikeHashtags(line)) continue;
    const c = clean(line);
    if (!c) continue;

    const heading = c.replace(/[:：].*$/, "").trim();
    const afterColon = c.includes(":") || c.includes("：") ? c.replace(/^[^:：]*[:：]/, "").trim() : "";
    if (INGREDIENT_HEADINGS.test(heading) && heading.length < 30) {
      section = "ingredients";
      if (afterColon) out.ingredients.push(...afterColon.split(",").map((s) => s.trim()).filter(Boolean));
      continue;
    }
    if (STEP_HEADINGS.test(heading) && heading.length < 30) {
      section = "steps";
      if (afterColon) out.steps.push(afterColon);
      continue;
    }
    if (NOTE_HEADINGS.test(heading) && heading.length < 20) {
      section = "notes";
      if (afterColon) out.notes.push(afterColon);
      continue;
    }

    if (section === "intro") intro.push(c);
    else if (section === "ingredients") out.ingredients.push(c);
    else if (section === "steps") out.steps.push(stripStepNumber(c));
    else out.notes.push(c);
  }

  // Without headings, guess: lines starting with a number + unit look like ingredients,
  // numbered sentences look like steps.
  if (!out.ingredients.length && !out.steps.length && intro.length > 1) {
    out.title = intro.shift() ?? "";
    for (const l of intro) {
      if (new RegExp(String.raw`^${STEP_NUMBER}\s*[.):：、）]\s+\S`).test(l) && l.length > 25) out.steps.push(stripStepNumber(l));
      else if (l.length < 60) out.ingredients.push(l);
      else out.notes.push(l);
    }
    return out;
  }

  out.title = intro[0] ?? "";
  out.notes.unshift(...intro.slice(1));
  return out;
}

// A web address inside pasted text, such as the xhslink.com link in RedNote's share text.
// Stops at spaces and at the full-width punctuation that often follows it in Chinese captions.
const LINK = /https?:\/\/[^\s<>"'，。！？、）】]+/i;

// Pulls the first link out of pasted text, so it can be saved as the recipe's source
// instead of being dropped or left in the notes as plain text.
export function extractLink(text: string): { link: string; text: string } {
  const match = text.match(LINK);
  if (!match) return { link: "", text };
  let link = match[0].replace(/[.,;:!?\]]+$/, "");
  // A closing bracket ends the link only when the link has no matching opening one, as in "(see https://…)".
  while (link.endsWith(")") && link.split("(").length < link.split(")").length) link = link.slice(0, -1).replace(/[.,;:!?\]]+$/, "");
  return { link, text: text.replace(link, "").replace(/[ \t]+$/gm, "").trim() };
}

// Small joining words stay lowercase in a title unless they come first.
const SMALL_WORDS = new Set(["a", "an", "and", "as", "at", "but", "by", "for", "from", "in", "into", "of", "on", "or", "the", "to", "with"]);

// Capitalizes a typed title, "salmon with garlic butter" → "Salmon with Garlic Butter".
// A word that already has a capital, like "BBQ" or "McDonald's", is left as typed.
export function capitalizeTitle(title: string): string {
  let first = true;
  return title.replace(/\S+/g, (word) => {
    const isFirst = first;
    first = false;
    if (/\p{Lu}/u.test(word) || (!isFirst && SMALL_WORDS.has(word))) return word;
    return word.replace(/\p{Ll}/u, (c) => c.toUpperCase());
  });
}
