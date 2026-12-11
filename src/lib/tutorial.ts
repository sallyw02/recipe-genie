// The tutorial slideshow: its slides, and the account flag that opens it once for a new account.
// Slides show made-up examples, so new and existing accounts see exactly the same thing.

// Kept in the Supabase login's user metadata. Sign-up sets "pending"; opening the tutorial sets "seen".
// Accounts made before the tutorial have no flag, so it only opens for them from the help button.
export const TUTORIAL_KEY = "tutorial";
export const TUTORIAL_PENDING = "pending";
export const TUTORIAL_SEEN = "seen";

export function tutorialPending(metadata: unknown): boolean {
  return (
    typeof metadata === "object" &&
    metadata !== null &&
    (metadata as Record<string, unknown>)[TUTORIAL_KEY] === TUTORIAL_PENDING
  );
}

export type TutorialExample = "week" | "add-meal" | "builder" | "saved-list" | "save-recipe" | "add-recipe";

export interface TutorialSlide {
  title: string;
  body: string;
  example: TutorialExample;
}

export const TUTORIAL_SLIDES: readonly TutorialSlide[] = [
  {
    title: "Plan your meals",
    body: "Everything starts with a plan for the week. Open the Planner tab, or Plan your meals on Home, to see Monday to Sunday with arrows to move between weeks.",
    example: "week",
  },
  {
    title: "Add a meal",
    body: "Click + in a slot and type a meal name. If it isn't one of your recipes yet, add its ingredients, one per line, and it's saved as a new recipe and planned at once. Then click Create the shopping list.",
    example: "add-meal",
  },
  {
    title: "Build a list for next week",
    body: "On the Shopping page, pick This week, Next week or Next 2 weeks, or choose your own dates. Everything planned is added up by aisle, with staples like salt folded into Probably have already. Click Save as shopping list to keep it.",
    example: "builder",
  },
  {
    title: "Edit, delete and clear items",
    body: "Open a saved list and tick items as you shop. Edit list shows a pencil to change an item and a trash can to delete it. Clear checked removes everything you ticked.",
    example: "saved-list",
  },
  {
    title: "Save a recipe",
    body: "Click Save a recipe on Home, or open the Recipes tab and click + Add recipe. Every recipe you save shows up in the Recipes tab.",
    example: "save-recipe",
  },
  {
    title: "Import or create",
    body: "Import fills in the recipe from a website link or copied text, like a post or your own notes. Create gives you a blank form to type it yourself. Check it over, then save.",
    example: "add-recipe",
  },
];
