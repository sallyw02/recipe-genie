import { Suspense } from "react";
import { ImportForm } from "@/components/import-form";
import { PageHeader } from "@/components/page-header";
import { EMPTY_RECIPE, RecipeForm } from "@/components/recipe-form";
import { listFacets } from "@/lib/data";

export default function NewRecipePage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Add a recipe"
        subtitle="Paste a link or caption and I'll do the magic, or write it down yourself."
        mood="excited"
        tone="mint"
      />
      <ImportForm />
      <div className="flex items-center gap-3 text-xs font-extrabold uppercase tracking-wider text-muted">
        <span className="h-0.5 flex-1 rounded-full bg-line" />
        or add manually
        <span className="h-0.5 flex-1 rounded-full bg-line" />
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
