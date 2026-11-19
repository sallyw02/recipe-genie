# How a recipe gets added

This is the flow behind the add a recipe page, from the Import tab's two boxes to a saved recipe. ADR 0004 explains why it works this way. GitHub draws the diagram below as a flowchart.

```mermaid
flowchart TD
    page["Import tab<br/>link box, copied text box"] --> choice{"What was filled in?"}

    choice -->|"Copied text"| text["Copied text<br/>link only saved as Original"]
    choice -->|"Link only"| blocked{"RedNote or Instagram?"}
    choice -->|"Create tab"| form

    blocked -->|"Yes"| ask["Ask for the copied text"]
    blocked -->|"No"| open["Open the website"]
    open -->|"Fails to open"| ask
    open --> read["Rules read the page<br/>recipe data, else page text"]

    text --> ai["AI fills the form<br/>one prompt for both"]
    read --> ai

    ai -->|"AI fails or over limit"| headings["Backup: heading parser"]
    ai -->|"AI fails, site had recipe data"| rules["Backup: rules reader's recipe"]
    ai -->|"AI fails, no recipe data"| ask

    ai --> form["Create tab, recipe form<br/>you check it, then Save"]
    headings --> form
    rules --> form

    form --> parse["Rules parse ingredients<br/>for the shopping list"]
```

Where each step lives in the code:

| Step | Code |
| --- | --- |
| The page, its two tabs and the Import boxes | `src/app/recipes/new/page.tsx`, `RecipeForm` in `src/components/recipe-form.tsx` |
| Choosing between text and link, then switching to Create | `fillRecipe`, `fillFromText`, `fillFromWebsite` and `fill` in `recipe-form.tsx` |
| RedNote or Instagram check | `siteBlocksImport` in `src/lib/constants.ts` |
| Opening the website | `readRecipeLink` in `src/lib/actions.ts`, `fetchRecipePage` in `src/lib/fetch-page.ts` |
| Rules reading the page | `extractRecipeFromHtml` and `websiteTextForAi` in `src/lib/recipe-import.ts` |
| The AI step and its daily limit | `organizeRecipe` in `actions.ts`, `organizeRecipeText` in `src/lib/ai.ts`, the prompt in `src/lib/recipe-ai.ts` |
| Heading parser backup | `splitRecipeText` in `src/lib/recipe-text.ts` |
| Saving | `saveRecipe` in `actions.ts` |
| Parsing ingredients | `parseIngredientBlock` in `src/lib/ingredients.ts` |

The edit page has its own AI step, "Reorganize with AI", which sends the recipe's current text through the same prompt. It fills in Type and Cuisine only when they are blank.
