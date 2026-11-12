import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AddMealForm } from "@/components/add-meal-form";
import { IngredientList } from "@/components/ingredient-list";
import { RecipeImage } from "@/components/recipe-card";
import { addRecipeToList, deleteRecipe, toggleFavorite } from "@/lib/actions";
import { categoryLabel, sourceLabel, sourceLink, sourceLinkLabel } from "@/lib/constants";
import { getRecipe, getToday, listShoppingLists, splitTags } from "@/lib/data";

export default function RecipePage({ params, searchParams }: PageProps<"/recipes/[id]">) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
      <RecipeView params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function RecipeView({ params, searchParams }: Pick<PageProps<"/recipes/[id]">, "params" | "searchParams">) {
  const { id } = await params;
  const { imported } = await searchParams;
  const [recipe, lists, today] = await Promise.all([getRecipe(Number(id)), listShoppingLists(), getToday()]);
  if (!recipe) notFound();

  const link = sourceLink(recipe.source_url);
  const steps = recipe.instructions.split("\n").map((s) => s.trim()).filter(Boolean);
  let stepNo = 0;
  const meta = [
    recipe.cuisine,
    categoryLabel(recipe.category),
    recipe.servings ? `serves ${recipe.servings}` : null,
    recipe.prep_minutes ? `${recipe.prep_minutes} min prep` : null,
    recipe.cook_minutes ? `${recipe.cook_minutes} min cook` : null,
  ].filter(Boolean);

  return (
    <article className="space-y-8">
      {imported && (
        <p className="rounded-lg bg-good-soft p-3 text-sm text-good">
          Imported. Check the ingredients and steps, then edit anything that needs fixing.
        </p>
      )}
      <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <RecipeImage src={recipe.image_url} title={recipe.title} className="aspect-[4/3] w-full rounded-xl" />
        <div className="flex flex-col gap-3">
          <Link href="/recipes" className="text-sm text-muted hover:text-ink">← All recipes</Link>
          <h1 className="page-title leading-tight">{recipe.title}</h1>
          {link && (
            <a href={link} target="_blank" rel="noreferrer" className="btn btn-primary self-start">
              {sourceLinkLabel(recipe.source_type)} ↗
            </a>
          )}
          <p className="text-sm text-muted">{meta.join(" · ")}</p>
          {recipe.description && <p className="whitespace-pre-line">{recipe.description}</p>}
          <div className="flex flex-wrap gap-1">
            {splitTags(recipe.tags).map((t) => (
              <Link key={t} href={`/recipes?tag=${encodeURIComponent(t)}`} className="rounded-full bg-surface-2 px-2 py-0.5 text-xs text-muted hover:text-ink">
                #{t}
              </Link>
            ))}
          </div>
          {!link && <p className="text-xs text-muted">From {sourceLabel(recipe.source_type)}</p>}
          <div className="mt-auto flex flex-wrap gap-2 pt-2">
            <form action={toggleFavorite}>
              <input type="hidden" name="id" value={recipe.id} />
              <button className="btn">{recipe.favorite ? "★ Favorited" : "☆ Favorite"}</button>
            </form>
            <Link href={`/recipes/${recipe.id}/edit`} className="btn">Edit</Link>
            <form action={deleteRecipe}>
              <input type="hidden" name="id" value={recipe.id} />
              <button className="btn text-accent">Delete</button>
            </form>
          </div>
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_280px]">
        <div className="space-y-8">
          <section>
            {recipe.ingredients.length ? (
              <IngredientList items={recipe.ingredients} servings={recipe.servings} />
            ) : (
              <p className="text-sm text-muted">No ingredients yet.</p>
            )}
          </section>

          {steps.length > 0 && (
            <section>
              <h2 className="mb-3 text-lg font-semibold">Steps</h2>
              <ol className="space-y-3">
                {steps.map((s, i) =>
                  s.startsWith("##") ? (
                    <li key={i} className="pt-2 text-xs font-semibold uppercase tracking-wide text-muted">{s.replace(/^#+\s*/, "")}</li>
                  ) : (
                    <li key={i} className="flex gap-3 text-sm leading-relaxed">
                      <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-accent-soft text-xs font-semibold text-accent">{++stepNo}</span>
                      <span>{s.replace(/^(step\s*)?\d+[.)]\s*/i, "")}</span>
                    </li>
                  ),
                )}
              </ol>
            </section>
          )}

          {recipe.notes && (
            <section className="rounded-xl bg-surface-2 p-4 text-sm">
              <h2 className="mb-1 font-semibold">Notes</h2>
              <p className="whitespace-pre-line">{recipe.notes}</p>
            </section>
          )}
        </div>

        <aside className="space-y-4">
          <div className="card p-4">
            <h2 className="mb-3 font-semibold">Plan it</h2>
            <AddMealForm recipeId={recipe.id} defaultServings={recipe.servings} date={today} />
          </div>
          <form action={addRecipeToList} className="card space-y-3 p-4">
            <h2 className="font-semibold">Add to a shopping list</h2>
            <input type="hidden" name="recipe_id" value={recipe.id} />
            <select name="list_id" className="input" defaultValue={lists[0]?.id ?? "new"}>
              <option value="new">New list</option>
              {lists.map((l) => (
                <option key={l.id} value={l.id}>{l.name}</option>
              ))}
            </select>
            {recipe.servings ? (
              <label className="flex items-center gap-2 text-sm">
                <span className="text-muted">Servings</span>
                <input type="number" name="servings" min={1} defaultValue={recipe.servings} className="input w-20" />
              </label>
            ) : null}
            <button className="btn w-full">Add ingredients</button>
          </form>
        </aside>
      </div>
    </article>
  );
}
