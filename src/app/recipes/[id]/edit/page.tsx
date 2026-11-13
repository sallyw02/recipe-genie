import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { RecipeForm } from "@/components/recipe-form";
import { getRecipe } from "@/lib/data";

// Gives "Reorganize with AI" time to finish on a long recipe.
export const maxDuration = 60;

export default function EditRecipePage({ params }: PageProps<"/recipes/[id]/edit">) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
      <EditRecipe params={params} />
    </Suspense>
  );
}

async function EditRecipe({ params }: Pick<PageProps<"/recipes/[id]/edit">, "params">) {
  const { id } = await params;
  const recipe = await getRecipe(Number(id));
  if (!recipe) notFound();

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <h1 className="page-title">Edit recipe</h1>
        <Link href={`/recipes/${recipe.id}`} className="btn">Cancel</Link>
      </div>
      <RecipeForm
        initial={{
          ...recipe,
          // A line like "salt and pepper" is stored as two ingredients sharing one line; show it once.
          ingredients: recipe.ingredients.map((i) => i.raw).filter((raw, n, all) => raw !== all[n - 1]).join("\n"),
        }}
      />
    </div>
  );
}
