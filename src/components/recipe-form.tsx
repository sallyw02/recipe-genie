"use client";

import { useActionState, useMemo, useState, useTransition } from "react";
import { organizeRecipe, type OrganizeResult, saveRecipe, type FormState } from "@/lib/actions";
import { DAILY_AI_IMPORTS, type OrganizedRecipe, recipeTextForAi } from "@/lib/recipe-ai";
import { CATEGORIES, COMMON_CUISINES, guessSourceType, SOURCE_TYPES, sourceTypeForLink } from "@/lib/constants";
import { formatQuantity, parseIngredientBlock } from "@/lib/ingredients";
import { extractLink, splitRecipeText } from "@/lib/recipe-text";

export interface RecipeFormValues {
  id?: number;
  title: string;
  description: string;
  source_type: string;
  source_url: string;
  image_url: string;
  cuisine: string;
  category: string;
  tags: string;
  servings: number | null;
  prep_minutes: number | null;
  cook_minutes: number | null;
  ingredients: string;
  instructions: string;
  notes: string;
}

export const EMPTY_RECIPE: RecipeFormValues = {
  title: "", description: "", source_type: "manual", source_url: "", image_url: "", cuisine: "",
  category: "", tags: "", servings: null, prep_minutes: null, cook_minutes: null,
  ingredients: "", instructions: "", notes: "",
};

export function RecipeForm({ initial, cuisines }: { initial: RecipeFormValues; cuisines: string[] }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveRecipe, {});
  const [v, setV] = useState(initial);
  const [paste, setPaste] = useState("");
  const set = (k: keyof RecipeFormValues) => (e: { target: { value: string } }) => setV({ ...v, [k]: e.target.value });

  // Setting the link also sets the source, so a RedNote link is saved as RedNote.
  const setLink = (e: { target: { value: string } }) => {
    const url = e.target.value;
    setV((cur) => ({ ...cur, source_url: url, source_type: sourceTypeForLink(cur.source_type, cur.source_url, url) }));
  };

  const setNumber = (k: "servings" | "prep_minutes" | "cook_minutes") => (e: { target: { value: string } }) => {
    const n = parseInt(e.target.value, 10);
    setV({ ...v, [k]: Number.isFinite(n) ? n : null });
  };

  const parsed = useMemo(() => parseIngredientBlock(v.ingredients), [v.ingredients]);
  const cuisineOptions = [...new Set([...cuisines, ...COMMON_CUISINES])].sort();

  const [organizing, startOrganizing] = useTransition();
  const [fillNotice, setFillNotice] = useState("");

  // Builds on the latest form values, since an AI reply can arrive after the person kept typing.
  function fill(
    text: string,
    r: Partial<OrganizedRecipe> & Pick<OrganizedRecipe, "title" | "ingredients" | "steps" | "notes">,
  ) {
    setV((cur) => ({
      ...cur,
      title: cur.title || r.title,
      description: cur.description || r.description || "",
      ingredients: [cur.ingredients, ...r.ingredients].filter(Boolean).join("\n"),
      instructions: [cur.instructions, ...r.steps].filter(Boolean).join("\n"),
      notes: [cur.notes, ...r.notes].filter(Boolean).join("\n"),
      servings: cur.servings ?? r.servings ?? null,
      prep_minutes: cur.prep_minutes ?? r.prepMinutes ?? null,
      cook_minutes: cur.cook_minutes ?? r.cookMinutes ?? null,
    }));
    setPaste((p) => (p === text ? "" : p));
  }

  // Empties the new-recipe form so the next fill starts fresh instead of adding to it.
  function clearForm() {
    setV(initial);
    setPaste("");
    setFillNotice("");
  }

  // Calls the AI action, treating a failed request like any other reason AI couldn't help.
  async function askAi(text: string): Promise<OrganizeResult> {
    const fd = new FormData();
    fd.set("text", text);
    try {
      return await organizeRecipe(fd);
    } catch {
      return { fallback: "AI import isn't working right now." };
    }
  }

  // New recipe: adds the organized pasted text to the form.
  // A link inside the pasted text goes into the empty Link box rather than to the AI, which drops links.
  function organizeWithAi() {
    const text = paste;
    const { link, text: caption } = extractLink(text);
    if (link) {
      setV((cur) => (cur.source_url ? cur : { ...cur, source_url: link, source_type: guessSourceType(link) }));
    }
    setFillNotice("");
    startOrganizing(async () => {
      const res = await askAi(caption);
      if (res.recipe) {
        fill(text, res.recipe);
        setFillNotice("Filled in by AI. Check it over before you save.");
      } else if (res.fallback) {
        fill(text, splitRecipeText(caption));
        setFillNotice(`${res.fallback} The text was sorted by headings instead.`);
      } else {
        setFillNotice(res.error ?? "Something went wrong. Try again.");
      }
    });
  }

  // Edit page: replaces the ingredients, steps and notes with an organized version of what's there.
  function reorganizeWithAi() {
    const text = recipeTextForAi(v);
    setFillNotice("");
    startOrganizing(async () => {
      const res = await askAi(text);
      if (res.recipe) {
        const r = res.recipe;
        setV((cur) => ({
          ...cur,
          title: cur.title || r.title,
          description: cur.description || r.description,
          ingredients: r.ingredients.join("\n"),
          instructions: r.steps.join("\n"),
          notes: r.notes.join("\n"),
          servings: cur.servings ?? r.servings,
          prep_minutes: cur.prep_minutes ?? r.prepMinutes,
          cook_minutes: cur.cook_minutes ?? r.cookMinutes,
        }));
        setFillNotice("Reorganized by AI. Check it over, then save, or leave without saving to keep the old version.");
      } else if (res.fallback) {
        setFillNotice(`${res.fallback} Nothing was changed.`);
      } else {
        setFillNotice(res.error ?? "Something went wrong. Try again.");
      }
    });
  }

  const canReorganize = Boolean(v.ingredients.trim() || v.instructions.trim() || v.description.trim());

  return (
    <form action={action} className="grid gap-6 lg:grid-cols-[1fr_320px]">
      {v.id && <input type="hidden" name="id" value={v.id} />}
      <div className="space-y-5">
        {!v.id && (
          <div className="card space-y-3 p-4">
            <div>
              <h2 className="font-semibold">Manual entry</h2>
              <p className="text-xs text-muted">
                For Instagram, RedNote, PDFs or your own recipes. Add the link to the original post, paste its caption
                in any format, and “Organize with AI” sorts it into ingredients and steps. If AI isn&apos;t available,
                it&apos;s sorted by headings like “Ingredients” and “Method” instead.
              </p>
            </div>
            <div>
              <label className="label" htmlFor="source_url">Link to the original post</label>
              <input id="source_url" name="source_url" type="url" value={v.source_url} onChange={setLink} className="input" placeholder="http://xhslink.com/…" />
            </div>
            <div>
              <label className="label" htmlFor="paste">Caption or copied text</label>
              <textarea id="paste" value={paste} onChange={(e) => setPaste(e.target.value)} rows={5} className="input font-mono text-xs" placeholder={"Garlic noodles\nIngredients:\n200g noodles\n4 cloves garlic\nMethod:\n1. Boil noodles…"} />
            </div>
            <button type="button" onClick={organizeWithAi} disabled={!paste.trim() || organizing} className="btn btn-primary">
              {organizing ? "Organizing…" : "Organize with AI"}
            </button>
            {fillNotice && <p className="text-xs" role="status">{fillNotice}</p>}
            <p className="text-xs text-muted">
              AI import sends the pasted text to Anthropic to organize it. Up to {DAILY_AI_IMPORTS} a day.
            </p>
          </div>
        )}

        {v.id && (
          <div className="card space-y-2 p-4">
            <button type="button" onClick={reorganizeWithAi} disabled={!canReorganize || organizing || pending} className="btn btn-primary">
              {organizing ? "Reorganizing…" : "Reorganize with AI"}
            </button>
            <p className="text-xs text-muted">
              Rewrites the ingredients, steps and notes below as one item or step per line. Nothing is saved until
              you click Save changes. This sends the recipe&apos;s text to Anthropic. Up to {DAILY_AI_IMPORTS} a day.
            </p>
            {fillNotice && <p className="text-xs" role="status">{fillNotice}</p>}
          </div>
        )}

        <div>
          <label className="label" htmlFor="title">Title</label>
          <input id="title" name="title" value={v.title} onChange={set("title")} className="input text-base" required />
        </div>
        <div>
          <label className="label" htmlFor="description">Description</label>
          <textarea id="description" name="description" value={v.description} onChange={set("description")} rows={2} className="input" />
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label className="label" htmlFor="ingredients">Ingredients, one per line</label>
            <textarea
              id="ingredients"
              name="ingredients"
              value={v.ingredients}
              readOnly={organizing} onChange={set("ingredients")}
              rows={12}
              className="input font-mono text-xs leading-relaxed"
              placeholder={"2 cups flour\n1 tsp salt\n3 large eggs"}
            />
          </div>
          <div>
            <span className="label">How it reads them</span>
            <ul className="card max-h-[17rem] divide-y divide-line overflow-auto text-xs">
              {parsed.length === 0 && <li className="p-3 text-muted">Type ingredients to see the quantities and units picked out for your shopping list.</li>}
              {parsed.map((p, i) => (
                <li key={i} className="flex gap-2 px-3 py-1.5">
                  <span className="w-20 shrink-0 font-medium text-accent">{formatQuantity(p.quantity, p.unit) || "—"}</span>
                  <span>
                    {p.name}
                    {p.note && <span className="text-muted">, {p.note}</span>}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div>
          <label className="label" htmlFor="instructions">Steps, one per line</label>
          <textarea id="instructions" name="instructions" value={v.instructions} readOnly={organizing} onChange={set("instructions")} rows={8} className="input" placeholder="Start a line with ## to add a section heading." />
        </div>
        <div>
          <label className="label" htmlFor="notes">Notes</label>
          <textarea id="notes" name="notes" value={v.notes} readOnly={organizing} onChange={set("notes")} rows={3} className="input" />
        </div>
      </div>

      <aside className="space-y-4">
        <div className="card space-y-4 p-4">
          <div>
            <label className="label" htmlFor="category">Type</label>
            <select id="category" name="category" value={v.category} onChange={set("category")} className="input">
              <option value="">Choose…</option>
              {CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>{c.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="cuisine">Cuisine</label>
            <input id="cuisine" name="cuisine" value={v.cuisine} onChange={set("cuisine")} list="cuisine-options" className="input" />
            <datalist id="cuisine-options">
              {cuisineOptions.map((c) => <option key={c} value={c} />)}
            </datalist>
          </div>
          <div>
            <label className="label" htmlFor="tags">Tags, comma separated</label>
            <input id="tags" name="tags" value={v.tags} onChange={set("tags")} className="input" placeholder="weeknight, spicy, meal prep" />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="label" htmlFor="servings">Serves</label>
              <input id="servings" name="servings" type="number" min={1} value={v.servings ?? ""} onChange={setNumber("servings")} className="input" />
            </div>
            <div>
              <label className="label" htmlFor="prep_minutes">Prep min</label>
              <input id="prep_minutes" name="prep_minutes" type="number" min={0} value={v.prep_minutes ?? ""} onChange={setNumber("prep_minutes")} className="input" />
            </div>
            <div>
              <label className="label" htmlFor="cook_minutes">Cook min</label>
              <input id="cook_minutes" name="cook_minutes" type="number" min={0} value={v.cook_minutes ?? ""} onChange={setNumber("cook_minutes")} className="input" />
            </div>
          </div>
        </div>

        <div className="card space-y-4 p-4">
          <div>
            <label className="label" htmlFor="source_type">Source</label>
            <select id="source_type" name="source_type" value={v.source_type} onChange={set("source_type")} className="input">
              {SOURCE_TYPES.map((s) => (
                <option key={s.value} value={s.value}>{s.label}</option>
              ))}
            </select>
          </div>
          {v.id && (
            <div>
              <label className="label" htmlFor="source_url">Link</label>
              <input id="source_url" name="source_url" type="url" value={v.source_url} onChange={setLink} className="input" placeholder="https://" />
            </div>
          )}
          <div>
            <label className="label" htmlFor="image_url">Photo URL</label>
            <input id="image_url" name="image_url" type="url" value={v.image_url} onChange={set("image_url")} className="input" placeholder="https://" />
          </div>
        </div>

        {state.error && <p className="rounded-lg bg-accent-soft p-3 text-sm text-accent">{state.error}</p>}
        <button className="btn btn-primary w-full py-2.5" disabled={pending}>
          {pending ? "Saving…" : v.id ? "Save changes" : "Save recipe"}
        </button>
        {!v.id && (
          <button type="button" onClick={clearForm} disabled={pending || organizing} className="btn w-full">
            Clear form
          </button>
        )}
      </aside>
    </form>
  );
}
