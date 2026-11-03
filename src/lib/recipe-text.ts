// Splits free text (an Instagram or RedNote caption, a copied blog post, notes)
// into a title, ingredient lines and steps using section headings. No AI involved.

export interface SplitRecipe {
  title: string;
  ingredients: string[];
  steps: string[];
  notes: string[];
}

const INGREDIENT_HEADINGS = /^(ingredients?|you(?:'ll)? need|what you need|shopping list|配料|食材|用料|材料|原料)(?![a-z])/i;
const STEP_HEADINGS = /^(instructions?|method|directions?|steps?|how to make( it)?|preparation|做法|步骤|制作方法|制作步骤|方法)(?![a-z])/i;
const NOTE_HEADINGS = /^(notes?|tips?|小贴士|贴士|注意)(?![a-z])/i;

const DECORATION = /^[\s#*•·▪️🔸🔹➡️👉✅✔️📝🛒🥘🍳👩‍🍳-]+|[\s:：*#]+$/gu;

function clean(line: string): string {
  return line.replace(DECORATION, "").trim();
}

// Step lines often start with "1.", "Step 2:", "①", "1）".
function stripStepNumber(line: string): string {
  return line.replace(/^(step\s*)?(\d+|[①-⑳])\s*[.):：、）]?\s*/i, "").trim();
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
      if (afterColon) out.ingredients.push(...afterColon.split(/[,，、]/).map((s) => s.trim()).filter(Boolean));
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
      if (/^(\d+|[①-⑳])\s*[.):：、）]\s+\S/.test(l) && l.length > 25) out.steps.push(stripStepNumber(l));
      else if (l.length < 60) out.ingredients.push(l);
      else out.notes.push(l);
    }
    return out;
  }

  out.title = intro[0] ?? "";
  out.notes.unshift(...intro.slice(1));
  return out;
}
