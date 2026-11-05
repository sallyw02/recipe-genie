# Recipe Genie

Recipe Genie is a personal app for one home cook. It keeps recipes, a weekly meal plan and the shopping lists made from that plan in one place.

## Recipes

**Recipe**:
A dish saved in the library with a title and ingredient lines, plus optional steps, servings, times, cuisine, category and tags. Only the title is required.
Avoid: Menu, dish, card

**Ingredient Line**:
One line of a recipe's ingredients, kept as the text that was typed and as a parsed quantity, unit, name and note. "1 1/2 cups flour, sifted" has quantity 1.5, unit cup, name flour and note sifted.
Avoid: Item, component

**Source**:
Where a recipe came from, such as a website, Instagram, RedNote, a PDF or my own cooking. It is a label and a link, and the app never fetches anything from it except during a website import.
Avoid: Origin, platform

**Category**:
The fixed kind of dish a recipe is, such as Main, Side, Breakfast or Dessert. Each recipe has at most one.
Avoid: Type, course

**Tag**:
A free-text label I add to recipes for filtering, such as "weeknight". A recipe can have several.
Avoid: Label, keyword

## Planning

**Meal Plan**:
The calendar of meals I intend to cook, viewed one week at a time.
Avoid: Schedule, calendar, menu

**Planned Meal**:
One entry on the Meal Plan, placed on a date and a Meal Slot. It points to a Recipe with a number of servings, or it is a Custom Meal.
Avoid: Event, booking, entry

**Meal Slot**:
The part of the day a Planned Meal belongs to. The slots are Breakfast, Lunch, Dinner and Snack / Baking.
Avoid: Mealtime, time slot

**Custom Meal**:
A Planned Meal that is free text with no recipe behind it, such as "Leftovers". It adds nothing to a shopping list.
Avoid: Note, placeholder

**Quick Meal**:
A proposed lightweight recipe with only a title and a few ingredients, such as "chicken and cabbage stir fry", so it can be planned and shopped for without writing steps. It is not built yet.
Avoid: Simple recipe, snack

## Shopping

**Shopping Preview**:
The combined ingredients for every Planned Meal in a chosen date range, before it is saved. Amounts are scaled by servings, compatible units are converted, and items are grouped by Aisle.
Avoid: Draft list, cart

**Shopping List**:
A saved copy of a Shopping Preview that I tick off while shopping. Changes to the Meal Plan after saving do not change it.
Avoid: Grocery list, cart, order

**Shopping Item**:
One line on a Shopping List, with a name, an amount, an Aisle and the recipes it came from. It can be checked off, edited or removed.
Avoid: Ingredient, entry

**Aisle**:
The store section a Shopping Item is grouped under, such as Produce or Dairy & Eggs. The app guesses it from keywords in the name.
Avoid: Category, section, department

## Staples

**Staple**:
An ingredient I always keep at home, listed on the Profile page. Items it matches fold into a "Probably have already" section at the bottom of a Shopping List instead of the main list.
Avoid: Pantry item, inventory, stock

**Cover**:
Another ingredient name a Staple also stands in for. The salt Staple covers sea salt and kosher salt. Covers come from presets or from my answers to "Does your salt cover sea salt?".
Avoid: Alias, synonym, match rule

**Running Low**:
The state of a Staple I am about to run out of. A Staple that is Running Low stops folding items away, so they appear on the next Shopping List.
Avoid: Out of stock, empty

**Have It**:
Leaving one item off one Shopping List because I already have some this time. It does not carry over to later lists.
Avoid: Skip, hide

**Always Have**:
Turning an item on a Shopping Preview or Shopping List into a Staple, so it folds away on every future list.
Avoid: Favorite, remember

**Need It**:
Bringing a folded item back onto the main part of one Shopping List, for when a Staple matched it but I need to buy it anyway.
Avoid: Keep, restore
