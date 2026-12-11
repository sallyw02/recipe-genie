// The tutorial tour: its steps, and the account flag that opens it once for a new account.
// Steps point at elements marked with data-tour, and never depend on the user's own data.

// Kept in the Supabase login's user metadata. Sign-up sets "pending"; opening the tour sets "seen".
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

export type TutorialExample = "planner" | "builder" | "saved-list" | "add-recipe";

export interface TutorialStep {
  path: string;
  // The data-tour value of the element to outline. The card still shows if it isn't on the page.
  target: string;
  title: string;
  body: string;
  example?: TutorialExample;
}

export const TUTORIAL_STEPS: readonly TutorialStep[] = [
  {
    path: "/",
    target: "plan-card",
    title: "Plan your meals",
    body: "Recipe Genie starts with a plan for the week. Click Next and we'll open the planner together.",
  },
  {
    path: "/plan",
    target: "plan-day",
    title: "Add a meal",
    body: "Each day has Breakfast, Lunch, Dinner and Snack / Baking. Click + in a slot and type a meal name. If it isn't one of your recipes yet, add its ingredients, one per line, and it's saved as a new recipe and planned at once.",
    example: "planner",
  },
  {
    path: "/plan",
    target: "create-list",
    title: "Create the shopping list",
    body: "When the week looks right, this button adds up the ingredients of every planned recipe and takes you to the Shopping page.",
  },
  {
    path: "/shopping",
    target: "list-builder",
    title: "Build a list for next week",
    body: "Pick This week, Next week or Next 2 weeks, or choose your own dates. The preview groups items by aisle and folds staples like salt into Probably have already. Click Save as shopping list to keep it.",
    example: "builder",
  },
  {
    path: "/shopping",
    target: "saved-lists",
    title: "Edit, delete and clear items",
    body: "Open a saved list and tick items as you shop. Edit list shows a pencil to change an item and a trash can to delete it. Clear checked removes everything you ticked.",
    example: "saved-list",
  },
  {
    path: "/",
    target: "save-recipe",
    title: "Save a recipe",
    body: "Back on Home, Save a recipe takes you straight to the add a recipe page. Next, we'll find the same thing from the Recipes tab, where your recipes live.",
  },
  {
    path: "/recipes",
    target: "add-recipe",
    title: "Your recipe gallery",
    body: "Every recipe you save shows up here as a card. Click + Add recipe to add a new one.",
  },
  {
    path: "/recipes/new",
    target: "recipe-tabs",
    title: "Import or create",
    body: "Import fills in the recipe from a website link or copied text, like a post or your own notes. Create gives you a blank form to type it yourself. Check it over, then save.",
    example: "add-recipe",
  },
];
