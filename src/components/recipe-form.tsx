"use client";

import { useActionState, useMemo, useState, useTransition } from "react";
import { type LinkResult, organizeRecipe, type OrganizeResult, readRecipeLink, saveRecipe, type FormState } from "@/lib/actions";
import { DAILY_AI_IMPORTS, type OrganizedRecipe, recipeTextForAi } from "@/lib/recipe-ai";
import { draftAsOrganized } from "@/lib/recipe-import";
import {
  CATEGORIES,
  cuisineOf,
  CUISINES,
  guessSourceType,
  PASTE_INSTEAD,
  siteBlocksImport,
  SOURCE_TYPES,
  sourceTypeForLink,
} from "@/lib/constants";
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
  servings: number | null;
  prep_minutes: number | null;
  cook_minutes: number | null;
  ingredients: string;
  instructions: string;
  notes: string;
}

export const EMPTY_RECIPE: RecipeFormValues = {
  title: "", description: "", source_type: "manual", source_url: "", image_url: "", cuisine: "",
  category: "", servings: null, prep_minutes: null, cook_minutes: null,
  ingredients: "", instructions: "", notes: "",
};

type FillValues = Partial<OrganizedRecipe> & Pick<OrganizedRecipe, "title" | "ingredients" | "steps" | "notes">;

const COULD_NOT_OPEN = `Couldn't open that page. Try again. ${PASTE_INSTEAD}`;

export function RecipeForm({ initial }: { initial: RecipeFormValues }) {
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
  // A cuisine saved before the list was fixed stays shown until it is changed. Saving files it under Other.
  const cuisineOptions: string[] = v.cuisine && !cuisineOf(v.cuisine) ? [...CUISINES, v.cuisine] : [...CUISINES];
  // A new recipe shows the full form once it has been filled in, or the person chose a blank one.
  const [showForm, setShowForm] = useState(Boolean(initial.id));
  const blockedLink = siteBlocksImport(v.source_url);

  const [organizing, startOrganizing] = useTransition();
  const [fillNotice, setFillNotice] = useState("");

  // Builds on the latest form values, since an AI reply can arrive after the person kept typing.
  function fill(text: string, r: FillValues, imageUrl = "") {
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
      category: cur.category || r.category || "",
      cuisine: cur.cuisine || r.cuisine || "",
      image_url: cur.image_url || imageUrl,
    }));
    setPaste((p) => (p === text ? "" : p));
    setShowForm(true);
  }

  // Empties the new-recipe form so the next fill starts fresh instead of adding to it.
  function clearForm() {
    setV(initial);
    setPaste("");
    setFillNotice("");
    setShowForm(false);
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

  // New recipe: pasted text wins, and the link is only saved. With just a link, the website is read
  // and its recipe organized the same way. Either way the result fills the form for review.
  function fillRecipe() {
    setFillNotice("");
    if (paste.trim()) fillFromText(paste);
    else fillFromWebsite(v.source_url.trim());
  }

  // A link inside the pasted text goes into the empty Link box rather than to the AI, which drops links.
  function fillFromText(text: string) {
    const { link, text: caption } = extractLink(text);
    if (link) {
      setV((cur) => (cur.source_url ? cur : { ...cur, source_url: link, source_type: guessSourceType(link) }));
    }
    startOrganizing(async () => {
      const res = await askAi(caption);
      if (res.recipe) {
        fill(text, res.recipe);
        setFillNotice("Filled in by AI. Check it over before you save.");
      } else if (res.fallback) {
        fill(text, splitRecipeText(caption));
        setFillNotice(`${res.fallback} The text was sorted by headings instead, so check it carefully.`);
      } else {
        setFillNotice(res.error ?? "Something went wrong. Try again.");
      }
    });
  }

  function fillFromWebsite(url: string) {
    startOrganizing(async () => {
      const fd = new FormData();
      fd.set("url", url);
      const page = await readRecipeLink(fd).catch((): LinkResult => ({ error: COULD_NOT_OPEN }));
      if (!page.text) {
        setFillNotice(page.error ?? COULD_NOT_OPEN);
        return;
      }
      const image = page.draft?.imageUrl ?? "";
      const res = await askAi(page.text);
      if (res.recipe) {
        fill("", res.recipe, image);
        setFillNotice("Filled in by AI from the website. Check it over before you save.");
      } else if (page.draft && page.rulesFound) {
        fill("", draftAsOrganized(page.draft), image);
        setFillNotice(`${res.fallback ?? res.error} The website's recipe data was used instead, so check it carefully.`);
      } else {
        setFillNotice(`${res.fallback ?? res.error} ${PASTE_INSTEAD}`);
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
          category: cur.category || r.category,
          cuisine: cur.cuisine || r.cuisine,
        }));
        setFillNotice("Reorganized by AI. Check it over, then save, or leave without saving to keep the old version.");
      } else if (res.fallback) {
        setFillNotice(`${res.fallback} Nothing was changed.`);
      } else {
        setFillNotice(res.error ?? "Something went wrong. Try again.");
      }
    });
  }

  const canFill = !organizing && Boolean(paste.trim() || (v.source_url.trim() && !blockedLink));

  // Enter in the link box fills the recipe while the form is still hidden, instead of submitting it.
  // Once the form shows, Enter saves as it does in any other field.
  function fillOnEnter(e: { key: string; preventDefault: () => void }) {
    if (e.key !== "Enter" || v.id || showForm) return;
    e.preventDefault();
    if (canFill) fillRecipe();
  }

  const canReorganize = Boolean(v.ingredients.trim() || v.instructions.trim() || v.description.trim());

  return (
    <form action={action} className="grid gap-6 lg:grid-cols-[1fr_320px]">
      {v.id && <input type="hidden" name="id" value={v.id} />}
      <div className="space-y-5">
        {!v.id && (
          <div className="card space-y-3 p-4">
            <div>
              <h2 className="font-semibold">Fill in from a website or a post</h2>
              <p className="text-xs text-muted">
                Paste a recipe website&apos;s link, or copy the text of a post, PDF or note into the copied text box. “Fill
                in recipe” sorts it into ingredients and steps for you to check.
              </p>
            </div>
            <div>
              <label className="label" htmlFor="source_url">Link to the recipe or post</label>
              <input id="source_url" name="source_url" type="url" value={v.source_url} onChange={setLink} onKeyDown={fillOnEnter} className="input" placeholder="https://www.example.com/best-banana-bread" />
              {blockedLink && !paste.trim() && !showForm && (
                <p className="mt-1 text-xs text-accent" role="status">
                  RedNote and Instagram posts can&apos;t be opened by the app. Copy the post&apos;s text into the copied
                  text box below, and the link is still saved as the original.
                </p>
              )}
            </div>
            <div>
              <label className="label" htmlFor="paste">Copied text, not needed for recipe websites</label>
              <textarea id="paste" value={paste} onChange={(e) => setPaste(e.target.value)} rows={5} className="input font-mono text-xs" placeholder={"Garlic noodles\nIngredients:\n200g noodles\n4 cloves garlic\nMethod:\n1. Boil noodles…"} />
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={fillRecipe}
                disabled={!canFill}
                className="btn btn-primary"
              >
                {organizing ? "Filling in…" : "Fill in recipe"}
              </button>
              {!showForm && (
                <button type="button" onClick={() => setShowForm(true)} disabled={organizing} className="btn">
                  Start with a blank form
                </button>
              )}
            </div>
            {fillNotice && <p className="text-xs" role="status">{fillNotice}</p>}
            <p className="text-xs text-muted">
              Fill in recipe sends the copied text, or the website&apos;s recipe, to Anthropic&apos;s AI to organize it. Up
              to {DAILY_AI_IMPORTS} a day.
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

        {/* Hidden rather than removed, so typed values survive until the form is shown. */}
        <div className="space-y-5" hidden={!showForm}>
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
      </div>

      <aside className="space-y-4" hidden={!showForm}>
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
            <select id="cuisine" name="cuisine" value={v.cuisine} onChange={set("cuisine")} className="input">
              <option value="">Choose…</option>
              {cuisineOptions.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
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
