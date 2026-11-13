import { EMPTY_RECIPE, RecipeForm } from "@/components/recipe-form";

// Gives "Fill in recipe" time to finish on a long recipe.
export const maxDuration = 60;

export default function NewRecipePage() {
  return (
    <div className="space-y-6">
      <h1 className="page-title">Add a recipe</h1>
      <RecipeForm initial={EMPTY_RECIPE} />
    </div>
  );
}
