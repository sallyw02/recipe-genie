# 4. Websites and copied text share one AI flow

Status: accepted, November 2026

## Context

The add a recipe page had two paths that behaved differently. Website import read a site's schema.org recipe data with rules and saved the recipe straight away. Manual entry sent a pasted caption to the AI and filled the form for review. A person had to know in advance which kind of source they had, and the two paths gave recipes in different shapes. Website recipes kept the site's wording and tags, while captions came back one ingredient per line in the "amount unit name" form, translated into English.

Type and Cuisine were also left to the person. Cuisine was free text, so the gallery menu could collect spellings like "italian" next to "Italian".

## Decision

The page has a link box, a copied text box and one "Fill in recipe" button. Copied text wins when both are filled, and the link is then only saved as the original. A link alone is opened and read by the existing rules in `src/lib/recipe-import.ts`. The site's recipe data, or the page's text when it has none, goes to the same Claude Haiku prompt that captions use (ADR 0002). Every path fills the recipe form, and nothing is saved until the person clicks Save. "Start with a blank form" skips the AI.

RedNote and Instagram links are flagged before anything loads, since those sites block automatic visits, and the page asks for the copied text. A site that fails to open gets the same request.

When the AI is unavailable, over the daily limit or finds no recipe, copied text falls back to the heading parser as before, and a website falls back to what the rules read from its recipe data. A website with no recipe data has no fallback and asks for the copied text.

The prompt also picks Type from the existing list and Cuisine from a fixed list with Other, leaving either blank when it can't tell. Cuisine is now a menu instead of free text. Recipes saved before the list keep their cuisine, which stays selectable on the edit page and is not changed by saving. Existing data is left as it is rather than migrated.

Tags are taken off the screens. Saved tags stay in the database, and saving a recipe no longer changes them.

This replaces ADR 0002's split between rule-based website import and AI for captions. The rest of ADR 0002 still holds.

## Consequences

Every recipe comes in the same shape and in English, with Type and Cuisine filled in, whatever its source.

A website import now costs about a tenth of a cent, takes a few seconds longer, and counts toward the 30 AI imports per account per day. Website text is sent to Anthropic, and the form says so.

The AI can reword a site's recipe slightly, where the rules copied it exactly. The person reviews the form before saving, as with any AI import.

Many large recipe sites block automatic visits, so the copied text box is often needed for them too.
