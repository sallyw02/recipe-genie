import { Suspense } from "react";
import { ImportForm } from "@/components/import-form";
import { EMPTY_RECIPE, RecipeForm } from "@/components/recipe-form";
import { listFacets } from "@/lib/data";

// Gives "Organize with AI" time to finish on a long recipe.
export const maxDuration = 60;

export default function NewRecipePage() {
  return (
    <div className="space-y-6">
      <h1 className="page-title">Add a recipe</h1>
      <ImportForm />
      <div className="flex items-center gap-3 text-xs uppercase tracking-wide text-muted">
        <span className="h-px flex-1 bg-line" />
        or add manually
        <span className="h-px flex-1 bg-line" />
      </div>
      <Suspense fallback={null}>
        <NewRecipeForm />
      </Suspense>
    </div>
  );
}

async function NewRecipeForm() {
  const { cuisines } = await listFacets();
  return <RecipeForm initial={EMPTY_RECIPE} cuisines={cuisines} />;
}
