"use client";

import { useActionState, useState } from "react";
import { addMeal, type FormState } from "@/lib/actions";
import { MEAL_SLOTS } from "@/lib/constants";
import type { RecipeOption } from "@/lib/data";

interface Props {
  recipes?: RecipeOption[];
  recipeId?: number;
  defaultServings?: number | null;
  date: string;
  slot?: string;
  onDone?: () => void;
  showDate?: boolean;
}

export function AddMealForm({ recipes, recipeId, defaultServings, date, slot = "dinner", onDone, showDate = true }: Props) {
  const [state, action, pending] = useActionState<FormState, FormData>(async (prev, fd) => {
    const result = await addMeal(prev, fd);
    if (!result.error) onDone?.();
    return result;
  }, {});
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<number | null>(recipeId ?? null);

  const matches = recipes?.filter((r) => r.title.toLowerCase().includes(query.toLowerCase())).slice(0, 8) ?? [];
  const pickedRecipe = recipes?.find((r) => r.id === picked);
  // Typing a saved recipe's exact name plans that recipe instead of saving a copy.
  const typed = query.trim().toLowerCase();
  const sameName = picked ? undefined : recipes?.find((r) => r.title.trim().toLowerCase() === typed);
  const recipeToPlan = pickedRecipe ?? sameName;

  return (
    <form action={action} className="space-y-3">
      {(picked ?? sameName) && <input type="hidden" name="recipe_id" value={picked ?? sameName?.id} />}
      {recipes && !recipeId && (
        <div>
          <label className="label">Recipe</label>
          {pickedRecipe ? (
            <div className="flex items-center justify-between rounded-lg bg-accent-soft px-3 py-2 text-sm">
              <span className="font-medium text-accent">{pickedRecipe.title}</span>
              <button type="button" className="text-xs text-muted hover:text-ink" onClick={() => setPicked(null)}>change</button>
            </div>
          ) : (
            <>
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                name="title"
                placeholder="Search recipes, or name a new one"
                className="input"
                autoFocus
              />
              {matches.length > 0 && (
                <ul className="mt-1 max-h-48 overflow-auto rounded-lg border border-line text-sm">
                  {matches.map((r) => (
                    <li key={r.id}>
                      <button type="button" onClick={() => setPicked(r.id)} className="w-full px-3 py-1.5 text-left hover:bg-surface-2">
                        {r.title}
                        {r.cuisine && <span className="text-xs text-muted"> · {r.cuisine}</span>}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {sameName && (
                <p className="mt-1 text-xs text-muted">You already have this recipe, so it will be planned as is.</p>
              )}
              {typed && !sameName && (
                <div className="mt-3">
                  <label className="label" htmlFor="quick-ingredients">Ingredients, one per line</label>
                  <textarea
                    id="quick-ingredients"
                    name="ingredients"
                    rows={4}
                    placeholder={"2 eggs\n3 tomatoes\n1 tbsp sugar"}
                    className="input"
                  />
                  <p className="mt-1 text-xs text-muted">Saved as a new recipe. Add steps or a link later from Recipes.</p>
                </div>
              )}
            </>
          )}
        </div>
      )}
      <div className="grid grid-cols-3 gap-2">
        {showDate ? (
          <div className="col-span-3 sm:col-span-1">
            <label className="label">Date</label>
            <input type="date" name="date" defaultValue={date} className="input" required />
          </div>
        ) : (
          <input type="hidden" name="date" value={date} />
        )}
        <div className={showDate ? "col-span-2 sm:col-span-1" : "col-span-2"}>
          <label className="label">Meal</label>
          <select name="slot" defaultValue={slot} className="input">
            {MEAL_SLOTS.map((s) => (
              <option key={s.value} value={s.value}>{s.label}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Servings</label>
          <input
            type="number"
            name="servings"
            min={1}
            key={recipeToPlan?.id}
            defaultValue={defaultServings ?? recipeToPlan?.servings ?? ""}
            className="input"
          />
        </div>
      </div>
      {state.error && <p className="text-sm text-accent">{state.error}</p>}
      <button className="btn btn-primary w-full" disabled={pending}>
        {pending ? "Adding…" : "Add to plan"}
      </button>
    </form>
  );
}
