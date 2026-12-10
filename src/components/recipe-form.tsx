"use client";

import { useActionState, useMemo, useRef, useState, useTransition } from "react";
import { type LinkResult, organizeRecipe, type OrganizeResult, readRecipeLink, saveRecipe, type FormState } from "@/lib/actions";
import { DAILY_AI_IMPORTS, type OrganizedRecipe, recipeTextForAi } from "@/lib/recipe-ai";
import { draftAsOrganized } from "@/lib/recipe-import";
import {
  CATEGORIES,
  cuisineOf,
  CUISINES,
  PASTE_INSTEAD,
  siteBlocksImport,
  SOURCE_TYPES,
  sourceTypeForLink,
} from "@/lib/constants";
import { formatQuantity, parseIngredientBlock } from "@/lib/ingredients";
import { emojiList, emojiToSave, MAX_EMOJI, PICKER_EMOJI } from "@/lib/emoji";
import { capitalizeTitle, extractLink, splitRecipeText } from "@/lib/recipe-text";
import { RecipeImage } from "./recipe-card";

export interface RecipeFormValues {
  id?: number;
  title: string;
  description: string;
  source_type: string;
  source_url: string;
  image_url: string;
  emoji: string;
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
  title: "", description: "", source_type: "manual", source_url: "", image_url: "", emoji: "", cuisine: "",
  category: "", servings: null, prep_minutes: null, cook_minutes: null,
  ingredients: "", instructions: "", notes: "",
};

type FillValues = Partial<OrganizedRecipe> & Pick<OrganizedRecipe, "title" | "ingredients" | "steps" | "notes">;

const COULD_NOT_OPEN = `Couldn't open that page. Try again. ${PASTE_INSTEAD}`;

type Tab = "import" | "create";
const TABS: { value: Tab; label: string }[] = [
  { value: "import", label: "Import" },
  { value: "create", label: "Create" },
];

export function RecipeForm({ initial }: { initial: RecipeFormValues }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveRecipe, {});
  const [v, setV] = useState(initial);
  const [paste, setPaste] = useState("");
  // Import's link box is separate from Create's Link field, so each tab's Reset leaves the other alone.
  const [importLink, setImportLink] = useState("");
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
  // The emoji saving will store, shown in the Cover preview.
  const picks = emojiList(v.emoji);
  const coverEmoji = emojiToSave(v.emoji, v.title, v.category);
  function toggleEmoji(e: string) {
    setV((cur) => {
      const now = emojiList(cur.emoji);
      const next = now.includes(e) ? now.filter((x) => x !== e) : [...now, e].slice(0, MAX_EMOJI);
      return { ...cur, emoji: next.join(" ") };
    });
  }
  // A cuisine saved before the list was fixed stays selectable, and saving leaves it as it is.
  const cuisineOptions: string[] = v.cuisine && !cuisineOf(v.cuisine) ? [...CUISINES, v.cuisine] : [...CUISINES];
  // A new recipe has two tabs: Import fills the form from a link or copied text, Create is the form itself.
  const isNew = !initial.id;
  const [tab, setTab] = useState<Tab>("import");
  const tabButtons = useRef<Partial<Record<Tab, HTMLButtonElement | null>>>({});
  const blockedLink = siteBlocksImport(importLink);

  const [organizing, startOrganizing] = useTransition();
  const [fillNotice, setFillNotice] = useState("");

  // Builds on the latest form values, since an AI reply can arrive after the person kept typing.
  // The import's link fills an empty Link field and sets the source, so a RedNote link is saved as RedNote.
  function fill(text: string, r: FillValues, link: string, imageUrl = "") {
    setV((cur) => ({
      ...cur,
      source_url: cur.source_url || link,
      source_type: cur.source_url || !link ? cur.source_type : sourceTypeForLink(cur.source_type, "", link),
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
    setTab("create");
    // The Fill in recipe button is about to be hidden, so focus moves to the Create tab instead of the page.
    tabButtons.current.create?.focus();
  }

  // Switching tabs by hand drops the last notice, which belonged to the tab being left.
  function chooseTab(next: Tab) {
    if (next !== tab) setFillNotice("");
    setTab(next);
  }

  // Left and Right arrows move between the two tabs, as screen readers expect of a tab bar.
  function tabOnArrow(e: { key: string; preventDefault: () => void }) {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const next: Tab = tab === "import" ? "create" : "import";
    chooseTab(next);
    tabButtons.current[next]?.focus();
  }

  // Import's reset empties its link and copied text, and leaves the form on Create alone.
  function resetImport() {
    setPaste("");
    setImportLink("");
    setFillNotice("");
  }

  // Create's reset empties every form field, so the next fill starts fresh instead of adding to it.
  function resetForm() {
    setV(initial);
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

  // New recipe: pasted text wins, and the link is only saved. With just a link, the website is read
  // and its recipe organized the same way. Either way the result fills the form for review.
  function fillRecipe() {
    setFillNotice("");
    if (paste.trim()) fillFromText(paste);
    else fillFromWebsite(importLink.trim());
  }

  // A link inside the pasted text is kept as the recipe's link when the link box is empty, rather than
  // sent to the AI, which drops links.
  function fillFromText(text: string) {
    const { link: linkInText, text: caption } = extractLink(text);
    const link = importLink.trim() || linkInText || "";
    startOrganizing(async () => {
      const res = await askAi(caption);
      if (res.recipe) {
        fill(text, res.recipe, link);
        setFillNotice("Filled in by AI. Check it over before you save.");
      } else if (res.fallback) {
        fill(text, splitRecipeText(caption), link);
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
        fill("", res.recipe, url, image);
        setFillNotice("Filled in by AI from the website. Check it over before you save.");
      } else if (page.draft && page.rulesFound) {
        fill("", draftAsOrganized(page.draft), url, image);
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

  const canFill = !organizing && Boolean(paste.trim() || (importLink.trim() && !blockedLink));

  // Enter in Import's link box fills the recipe instead of submitting the form. On Create, Enter saves.
  function fillOnEnter(e: { key: string; preventDefault: () => void }) {
    if (e.key !== "Enter") return;
    e.preventDefault();
    if (canFill) fillRecipe();
  }

  const canReorganize = Boolean(v.ingredients.trim() || v.instructions.trim() || v.description.trim());

  return (
    <form action={action} className="space-y-6">
      {v.id && <input type="hidden" name="id" value={v.id} />}

      {isNew && (
        <div role="tablist" aria-label="Add a recipe" data-tour="recipe-tabs" className="grid grid-cols-2 gap-1 rounded-full border border-line bg-surface p-1">
          {TABS.map((t) => (
            <button
              key={t.value}
              type="button"
              role="tab"
              id={`tab-${t.value}`}
              ref={(el) => {
                tabButtons.current[t.value] = el;
              }}
              aria-selected={tab === t.value}
              aria-controls={`panel-${t.value}`}
              tabIndex={tab === t.value ? 0 : -1}
              onClick={() => chooseTab(t.value)}
              onKeyDown={tabOnArrow}
              className={`rounded-full px-4 py-2 text-sm font-semibold transition ${tab === t.value ? "bg-accent text-accent-ink" : "text-muted hover:text-ink"}`}
            >
              {t.label}
            </button>
          ))}
        </div>
      )}

      {/* Both panels stay in the page while hidden, so typed values survive switching tabs. */}
      {isNew && (
        <div role="tabpanel" id="panel-import" aria-labelledby="tab-import" hidden={tab !== "import"} className="card space-y-4 p-4 sm:p-6">
          <p className="text-sm text-muted">
            Paste a recipe website&apos;s link, or copy the text of a post, PDF or note. For a post, add its link too so
            the recipe links back to it.
          </p>
          <div>
            <label className="label" htmlFor="import_link">Link</label>
            <input id="import_link" type="url" value={importLink} onChange={(e) => setImportLink(e.target.value)} onKeyDown={fillOnEnter} className="input" placeholder="https://www.example.com/banana-bread" />
            {blockedLink && !paste.trim() && (
              <p className="mt-1 text-xs text-accent" role="status">
                RedNote and Instagram posts can&apos;t be opened. Copy the post&apos;s text into the box below.
              </p>
            )}
          </div>
          <div>
            <label className="label" htmlFor="paste">Copied text</label>
            <textarea id="paste" value={paste} onChange={(e) => setPaste(e.target.value)} rows={14} className="input font-mono text-sm leading-relaxed" placeholder={"Garlic noodles\nIngredients:\n200g noodles\n4 cloves garlic\nMethod:\n1. Boil noodles…"} />
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={fillRecipe} disabled={!canFill} className="btn btn-primary">
              {organizing ? "Filling in…" : "Fill in recipe"}
            </button>
            <button type="button" onClick={resetImport} disabled={organizing} className="btn">
              Reset
            </button>
          </div>
          {fillNotice && <p className="text-sm" role="status">{fillNotice}</p>}
          <p className="text-xs text-muted">Uses Anthropic&apos;s AI. Up to {DAILY_AI_IMPORTS} a day.</p>
        </div>
      )}

      <div
        role={isNew ? "tabpanel" : undefined}
        id={isNew ? "panel-create" : undefined}
        aria-labelledby={isNew ? "tab-create" : undefined}
        hidden={isNew && tab !== "create"}
        className="grid gap-6 lg:grid-cols-[1fr_320px]"
      >
        <div className="space-y-5">
          {isNew && fillNotice && <p className="rounded-lg bg-accent-soft p-3 text-sm" role="status">{fillNotice}</p>}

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

          <div className="space-y-5">
            <div>
              <label className="label" htmlFor="title">Title</label>
              <input
                id="title"
                name="title"
                value={v.title}
                onChange={set("title")}
                // Only a title typed here is capitalized, so an untouched one is saved as it was.
                onBlur={() => setV((cur) => (cur.title === initial.title ? cur : { ...cur, title: capitalizeTitle(cur.title) }))}
                className="input text-base"
                required
              />
            </div>
            <div>
              <label className="label" htmlFor="description">Description</label>
              <textarea id="description" name="description" value={v.description} onChange={set("description")} rows={2} className="input" />
            </div>

            <fieldset className="space-y-3">
              <legend className="label">Cover</legend>
              <div className="grid gap-4 sm:grid-cols-[14rem_1fr]">
                <RecipeImage
                  src={v.image_url || null}
                  title={v.title}
                  emoji={coverEmoji.join(" ")}
                  className="aspect-[4/3] w-full max-w-56 rounded-xl"
                />
                <div className="space-y-2">
                  <label className="label" htmlFor="image_url">Photo URL</label>
                  <input id="image_url" name="image_url" type="url" value={v.image_url} onChange={set("image_url")} className="input" placeholder="https://" />
                  <p className="text-xs text-muted">
                    A photo shows first. Without one, the cover shows the emoji below.
                  </p>
                </div>
              </div>
              <input type="hidden" name="emoji" value={v.emoji} />
              <div className="flex flex-wrap items-center gap-2 text-sm">
                {picks.length ? (
                  <>
                    <span>Picked {picks.join("")}. Up to {MAX_EMOJI}, tap one again to remove it.</span>
                    <button type="button" onClick={() => setV((cur) => ({ ...cur, emoji: "" }))} className="btn px-2 py-0.5 text-xs">
                      Clear
                    </button>
                  </>
                ) : (
                  <span>Using {coverEmoji.join("")} from the title. Pick up to {MAX_EMOJI} below to choose your own.</span>
                )}
              </div>
              <div role="group" aria-label="Recipe emoji" className="grid max-h-44 grid-cols-8 gap-1 overflow-y-auto rounded-lg border border-line p-1.5 sm:grid-cols-12">
                {PICKER_EMOJI.map((e) => {
                  const on = picks.includes(e);
                  return (
                    <button
                      key={e}
                      type="button"
                      onClick={() => toggleEmoji(e)}
                      aria-pressed={on}
                      disabled={!on && picks.length >= MAX_EMOJI}
                      className={`grid h-10 place-items-center rounded-lg text-2xl transition disabled:opacity-30 ${on ? "bg-accent-soft ring-2 ring-accent" : "hover:bg-accent-soft"}`}
                    >
                      {e}
                    </button>
                  );
                })}
              </div>
            </fieldset>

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
            <div>
              <label className="label" htmlFor="source_url">Link</label>
              <input id="source_url" name="source_url" type="url" value={v.source_url} onChange={setLink} className="input" placeholder="https://" />
            </div>
          </div>

          {state.error && <p className="rounded-lg bg-accent-soft p-3 text-sm text-accent">{state.error}</p>}
          <button className="btn btn-primary w-full py-2.5" disabled={pending}>
            {pending ? "Saving…" : v.id ? "Save changes" : "Save recipe"}
          </button>
          {isNew && (
            <button type="button" onClick={resetForm} disabled={pending || organizing} className="btn w-full">
              Reset
            </button>
          )}
        </aside>
      </div>
    </form>
  );
}
