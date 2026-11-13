# 2. Pasted recipe text can be organized by an AI model

Status: accepted, November 2026. The split between website import and pasted text is replaced by ADR 0004.

## Context

Most recipes people save come from RedNote posts and Instagram Reels. Their captions have no common format. Some use headings like "食材" or "Method", some mix ingredients into the steps, and some have no structure at all. The rule-based parser in `src/lib/recipe-text.ts` sorts lines by finding headings, so every new source needed another rule, and a rule written for one creator rarely helped with the next.

Turning captions into tidy recipes isn't the app's main job. That job is turning planned meals into a shopping list. Sending people to a separate app such as ReciMe to clean up recipes was considered and rejected, because the point of Recipe Genie is to keep everything in one place.

## Decision

On the new-recipe form, "Organize with AI" replaces the quick-fill box's "Fill in the form" button and is its only button. It sends the pasted text to Claude Haiku 5.5 through the Anthropic API. The model must reply in a fixed shape (title, description, ingredient lines, steps, notes, servings and times), and the server checks that shape again before using it. The result fills in the form, and nothing is saved until the person reviews it and clicks save.

Ingredient lines are asked for in the "amount unit name" form that `src/lib/ingredients.ts` already parses, in the caption's own language. Unit conversion, aisles and the shopping list stay rule-based.

The edit page has a "Reorganize with AI" button that sends the recipe's current text through the same action and replaces the ingredients, steps and notes with the result. It is how a messy website import, a heading-sorted caption or an older recipe gets tidied, without separate AI code for each way a recipe comes in.

This first version takes text only. Screenshots and multi-image posts are a later step. Recipes that are only spoken in a video are not covered.

Each account can organize 30 recipes a day, counted in the `ai_import_usage` table. The count resets at midnight UTC. An import is counted when the call starts, so parallel requests cannot pass the limit, and handed back if the call errors or returns no usable recipe. When the limit is reached, the API key is missing, or the call fails or is refused, the form falls back to the rule-based heading parser and says so. That parser is no longer offered as a separate button, because a rule-based check of whether it worked would miss the same captions the rules miss. Text sent to the model is capped at 20,000 characters, enough for a full recipe-site page. The new-recipe and edit pages set `maxDuration` to 60 seconds so a slow reply can still finish.

The API key lives only in server environment settings. The form tells people that pasted text is sent to Anthropic.

## Consequences

Captions in any format can be imported without writing new rules, at a cost well under a tenth of a cent per recipe. A monthly spending limit is set in the Anthropic console as a backstop.

The app now depends on an outside paid service for this one feature. If the service is down or the key is removed, importing still works through the rule-based parser, only less well.

Pasted recipe text leaves the app and is processed by Anthropic.

The model can still misread a caption. Because the result fills the form instead of being saved directly, a person always checks it first.

The project description in AGENTS.md no longer says the app uses no AI.
