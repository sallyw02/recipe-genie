# Glossary

These are the shared names for Recipe Genie's screens and the things on them. Use them in issues, PRs and conversations so everyone means the same thing. The last column gives the name in the code when it differs from the word on screen.

When a new screen or feature needs a name, add it here in the same PR.

## Getting around

| Term | What it means | In the code |
| --- | --- | --- |
| Tab | One of the four links in the top bar: Home, Recipes, Planner and Shopping. | `nav.tsx` |
| Profile button | The round face in the top right corner. It opens the Profile page, where you see your email and log out. | `/profile` |
| Home page | The page under the Home tab. It has the Plan card, the "Save a recipe" link and the next 7 days strip. | `/`, `Dashboard` |
| Plan card | The big colored card at the top of the Home page. It says how many meals are planned this week and next week, and how many after that when there are any, and opens the Planner on this week. Shopping lists are made from the Planner's "Create the shopping list" button or the Shopping tab, not from Home. | `PlanCard`, `getDashboard` |
| Next 7 days strip | The row of seven day boxes on the Home page that shows what is planned from today onward. | `getDashboard` |
| Help button | The grey question mark just left of the profile button. It opens the tutorial at any time. | `HelpButton` |
| Tutorial | A short tour that moves from Home through the Planner, Shopping and Recipes pages, outlining the part of each page it describes, in a tour card with a small made-up example. It opens by itself the first time a new account lands on Home. | `tutorial.ts`, `TutorialProvider` |
| Account | Each person's private login. Nobody can see another account's recipes, plans or lists. | `session.ts` |

## Recipes

| Term | What it means | In the code |
| --- | --- | --- |
| Recipe gallery | The page under the Recipes tab. It shows every saved recipe as a grid of recipe cards, with the gallery filters above. | `/recipes`, `RecipeLibrary` |
| Gallery filters | The search box, cuisine menu, type chips and Favorites chip above the gallery. They can be combined, and "Clear" resets them. | `RecipeFilters` |
| Recipe card | One tile in the recipe gallery. It shows the cover, title, favorite star, a summary line with cuisine, type, total time and ingredient count, and an "Original" link. Clicking the card opens recipe details. | `RecipeCard` |
| Recipe details | The full page for one recipe, opened by clicking a recipe card. It has the recipe header, ingredients, steps, notes and the side panel. | `/recipes/[id]`, `RecipeView` |
| Recipe header | The top of recipe details: cover, title, "Open original" button, summary line, description, and the Favorite, Edit and Delete buttons. | |
| Servings scaler | The Serves control above the ingredients on recipe details. Its minus and plus buttons rescale the amounts shown, without changing the saved recipe. | `IngredientList` |
| Side panel | The two boxes beside the ingredients on recipe details. "Plan it" puts the recipe on the meal planner, and "Add to a shopping list" copies its ingredients into a saved list. | `AddMealForm`, `addRecipeToList` |
| Add a recipe page | The page behind the "+ Add recipe" button. It has two tabs, Import and Create, switched with the bar at the top. | `/recipes/new` |
| Import tab | The tab the add a recipe page opens on. It has a link box, a large copied text box, the Fill in recipe button and a Reset button that empties both boxes. A successful fill switches to the Create tab and copies the link into its Link field. | `importLink`, `resetImport` |
| Create tab | The tab with the recipe form, empty until you type or Fill in recipe fills it. Its Reset button empties every field and leaves the Import tab alone. | `resetForm` |
| Copied text | The text pasted into the copied text box, in any format, such as a RedNote caption, a PDF or your own notes. | `paste` |
| Fill in recipe | The button that turns copied text, or a recipe website's link, into a filled recipe form to check before saving. Copied text wins when both boxes are filled, and the link is then only saved. A website's published recipe data, or else its page text, is sent to Claude Haiku. RedNote and Instagram links can't be opened, so the page asks for the copied text. If AI is unavailable, copied text is sorted by headings like "Ingredients" and "Method", and a website's recipe data is used as it is. There is a daily limit. | `readRecipeLink`, `organizeRecipe`, `recipe-ai.ts`, `recipe-import.ts` |
| Reorganize with AI | The same idea on the edit page. It rewrites the existing ingredients, steps and notes one per line, and nothing is saved until "Save changes". | `reorganizeWithAi` |
| Recipe form | The fields from Title to Link, used on the Create tab and the edit page. Leaving the Title field capitalizes each word except small ones like "with" and "and". | `RecipeForm`, `capitalizeTitle` |
| Cover | The picture on a recipe card and in the recipe header. It is the photo when there is one, else the recipe emoji, else the title's first letter for recipes saved before emoji. The Cover section under Description on the recipe form has the Photo URL box and the emoji grid. | `RecipeImage` |
| Recipe emoji | Up to 5 food emoji saved with a recipe. You pick them from the emoji grid, or saving picks them from food words in the title, in title order, with the Type's emoji when none match. Recipes saved before emoji keep none until they are saved again. | `emoji`, `autoEmoji`, `emoji.ts` |
| Edit page | The page behind the Edit button on recipe details. | `/recipes/[id]/edit` |
| Original link | The web address a recipe came from. It shows as "Original" on the recipe card and "Open original" on recipe details. | `source_url`, `sourceLink` |
| Source | Where a recipe came from, such as My own, Website, Instagram or RedNote. Recipe details shows "From" plus the source only when there is no original link. | `source_type` |
| Type | The kind of dish, such as Main, Side or Dessert. The screen says Type and the code says category. Fill in recipe chooses one when the text doesn't say. | `category`, `CATEGORIES` |
| Cuisine | The cooking tradition, picked from a fixed list such as Italian or Thai, with Other for the rest. Fill in recipe chooses one when the text doesn't say. Recipes saved before the list keep the cuisine they had. | `cuisine`, `CUISINES` |
| Favorite | A recipe you starred. The Favorites chip in the gallery shows only these. | `favorite` |

## Planner

| Term | What it means | In the code |
| --- | --- | --- |
| Meal planner | The page under the Planner tab. It shows one week at a time, Monday to Sunday, with arrows to move between weeks. | `/plan`, `Planner` |
| Day column | One of the seven columns in the meal planner. Today's column is tinted. | |
| Meal slot | A row within a day: Breakfast, Lunch, Dinner or Snack / Baking. | `slot`, `MEAL_SLOTS` |
| Planned meal | One entry in a meal slot. A recipe meal links to recipe details and counts toward shopping. | `meal_plan` |
| Free-text meal | A planned meal with only a name, such as "Eat out", and no recipe. It adds nothing to shopping and appears in grey italics. | `recipe_id` is null |
| Add meal box | The form that opens from a meal slot's add button. You search your recipes, or type a new name with ingredients to save it as a new recipe and plan it at once. | `AddMealButton`, `AddMealForm`, `addMeal` |
| Planned servings | How many servings a planned meal is for. When it differs from the recipe, the slot shows it as "×4". | `servings` |
| Copy last week | The button that copies every planned meal from the previous week into the week on screen. | `copyWeek` |

## Shopping

| Term | What it means | In the code |
| --- | --- | --- |
| Shopping page | The page under the Shopping tab. Saved lists are at the top and the list builder is below. | `/shopping` |
| List builder | The "Build a list from your meal plan" box. You choose a date range with the This week, Next week or Next 2 weeks chips, or with From and To dates. | |
| List preview | The added-up, aisle-grouped list for the chosen dates, before it is saved. Changes here stay on this screen until you click "Save as shopping list". If a saved list already covers those dates, a note links to it and the button says "Save another copy". | `PlanPreview`, `getPlannedShopping`, `aggregateIngredients` |
| Saved list | A shopping list you saved. It has its own page where you rename it, check off items and add more. | `/shopping/[id]`, `ShoppingListView` |
| Aisle | A group heading on a list, such as Produce or Dairy. | `AISLES` |
| Item | One line on a list. It shows the ingredient name, the added-up amount, and below it the names of the recipes that need it. | `ShoppingItem`, `sources` |
| Pantry staple | A common ingredient most kitchens already have, such as salt or oil. Staples start in "Probably have already". | `staples.ts`, ADR 0001 |
| Have it | The button on an item that leaves it off this list only, because you already have it. | `have` |
| Probably have already | The folded section at the bottom of a list preview or saved list. It holds pantry staples and items marked "Have it". | `isFolded` |
| Add back | The button that moves an item from "Probably have already" back onto the list. | `keep` |
| Checked item | An item you ticked off on a saved list. "Clear checked" removes all of them. | `checked` |
| Edit mode | What "Edit list" turns on for a saved list. Each item gets pencil and trash buttons, which stay hidden otherwise to keep the list easy to scan. | `editMode` |
