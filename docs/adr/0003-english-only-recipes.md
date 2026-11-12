# 3. Recipes are stored in English only

Status: accepted, November 2026

## Context

Recipes came in from both English and Chinese sources and were saved in whichever language the caption used. The same dish could end up under two names, so finding a recipe meant searching in both languages. Every rule-based list also carried two vocabularies. The ingredient parser knew Chinese units and counter words, the aisle keywords and staples listed Chinese names, and the caption splitter knew Chinese headings. Each new Chinese term needed adding in several places.

ADR 0002 asked the model to keep the caption's own language. Since the model already reads every pasted caption, it can translate at the same time.

## Decision

All recipe content is in English. "Organize with AI" and "Reorganize with AI" translate the title, description, ingredients, steps and notes into English. Ingredients use the plain English name a shopper would look for, such as "light soy sauce" for 生抽. Units are written as English unit words in the caption's own measuring system, so 克 becomes g and 斤 becomes 500 g, but grams never become ounces. This replaces the "caption's own language" rule in ADR 0002.

The rule-based code reads English only. Chinese units, counter words, aisle keywords, staples and section headings are removed from `src/lib/ingredients.ts`, `src/lib/staples.ts` and `src/lib/recipe-text.ts`. This replaces the Chinese staple names described in ADR 0001. Trailing quantities such as "Flour 200g" still parse, because English captions use them too. The "Chinese" cuisine tag stays, since it names a style of cooking.

Recipes already saved in Chinese are not converted automatically.

## Consequences

Search, staples and aisles only need English vocabulary, and one dish has one name.

When the AI is unavailable, a Chinese caption falls back to the English-only heading parser and comes through mostly unsorted. The person can try again later or translate it by hand.

Recipes saved in Chinese keep the amounts stored when they were saved, but their ingredients land in the Other aisle and no longer match staples. Saving one again without converting it re-parses its lines and drops the amounts. Using "Reorganize with AI" before saving converts it.

The translation of less common ingredient names depends on the model and was checked on only one caption. The person reviews the form before saving, as with any AI import.
