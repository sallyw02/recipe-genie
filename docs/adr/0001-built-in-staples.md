# 1. Staples are one built-in list

Status: accepted, November 2026

## Context

Recipe Genie's main job is turning planned recipes into a shopping list. Staples exist so that things most people already have, like salt and soy sauce, don't clutter that list.

Until now each account kept its own staples on the Profile page. Making that work needed a lot of matching logic. A staple could cover other names ("salt" covering "sea salt"), a specific staple covered a general ingredient but not the reverse, close matches triggered a question on the shopping preview, and staples could be marked as running low. Every new recipe source, including Chinese captions, raised new questions about how specific a match should be. Most of the effort went into cross-referencing what a person has at home, which is not what the app is for.

## Decision

Staples are a fixed, built-in list of shelf-stable pantry items in `src/lib/staples.ts`, the same for every account. It includes common English names and, for many items, their Chinese names. A shopping item folds into "Probably have already" only when its normalized name is on that list exactly. There is no partial or close matching.

Fresh items that run out every week, such as eggs, milk, butter, garlic, ginger and onions, are left off so they are not forgotten.

On the shopping preview and the saved list, "Add back" puts a folded item back on that one list. Nothing is remembered between lists.

The Profile staples page, "also covers" pairings, close-match questions, "running low" and "Always have" are removed. The `staples` and `staple_covers` tables stay in the database for now, unused, so no data is lost. Dropping them is a separate decision.

## Consequences

Matching is simple and predictable. Covering a new variant, like another kind of salt, means adding a name to the list in code.

People can't tailor the list. Someone who never keeps fish sauce will need to add it back each time it appears. If that becomes a common complaint, the app could remember added-back items per account, which would bring back a small amount of per-person data.

Existing staples data is ignored. Anyone who relied on their own Profile staples will see the built-in list instead.
