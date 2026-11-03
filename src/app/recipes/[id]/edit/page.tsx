import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PageHeader } from "@/components/page-header";
import { RecipeForm } from "@/components/recipe-form";
import { getRecipe, listFacets } from "@/lib/data";

export default function EditRecipePage({ params, searchParams }: PageProps<"/recipes/[id]/edit">) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
      <EditRecipe params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function EditRecipe({
  params,
  searchParams,
}: Pick<PageProps<"/recipes/[id]/edit">, "params" | "searchParams">) {
  const { id } = await params;
  const { imported } = await searchParams;
  const [recipe, facets] = await Promise.all([getRecipe(Number(id)), listFacets()]);
  if (!recipe) notFound();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Edit recipe"
        subtitle="Tweak away, I'll keep everything tidy."
        mood="wink"
        prop="spoon"
        tone="sand"
        actions={<Link href={`/recipes/${recipe.id}`} className="btn">Cancel</Link>}
      />
      {imported === "partial" && (
        <p className="note">
          This page had no structured recipe data, so only the title, photo and whatever could be read from its
          description were saved. Fill in the rest below.
        </p>
      )}
      <RecipeForm
        cuisines={facets.cuisines}
        initial={{
          ...recipe,
          // A line like "salt and pepper" is stored as two ingredients sharing one line; show it once.
          ingredients: recipe.ingredients.map((i) => i.raw).filter((raw, n, all) => raw !== all[n - 1]).join("\n"),
        }}
      />
    </div>
  );
}
