# Prompt Log

This log is for the class learning objective, which is to understand where AI tools succeeded or failed and how I adapted my prompts and instructions over the weeks. It tracks my prompting practice, not the codebase. Features, design decisions and scope changes belong in commits and ADRs.

Claude keeps this log by observing how I work with it. At the end of a session, Claude looks back at how I prompted and records an entry only if it sees one of these moments.

- My prompting improved, such as a new habit that gave better results than what I did before.
- A prompt failed or gave a poor result, and I changed how I asked. Log both versions.
- The AI failed in a way that changed how I instruct it or check its work.
- I changed how I use the tools or where my instructions live, such as turning a repeated request into a skill or a rule in AGENTS.md.

A prompt does not qualify just because it built a feature, produced a document or led to a decision. Most sessions will have no entry, and that is fine.

Entries are snapshots of what happened at the time. Never update a past entry. If a later change matters, it gets its own entry.

Each entry uses this format.

```
## <number>. <short title>
Date: YYYY-MM-DD
Stage: planning | prototyping | implementation | testing | review | CI/CD
Tool: Claude Code (skill or agent used, if any)

Prompt:
> exact prompt text, plus the earlier version if this one replaced it

Result: where the AI succeeded or failed, in one or two sentences.

Changes and why: what changed in how I prompt compared with before, and why this counts as an improvement or a key moment.

Links: related PR, commit or file, if any.
```

## 1. Kickoff prompt for the first version
Date: 2026-11-02
Stage: prototyping
Tool: Claude Code

Prompt:
> I want to work on a webapp that helps me save recipes, plans meals for upcoming weeks, share list with friends. It should have these main features to start with
>
> * Save my recipes from different sources e.g. instagram, rednote, pdfs and extracts recipes/
> * Turn recipes into ingredients for shopping list
> * Save a collection of menus I either inputted manually or extracted from a different source, have some filters for organizing them e.g. by cuisine type, bakery vs. food, etc
> * Plan meals for upcoming days/weeks in a calender view
> * At a glance, see what ingredients I need to batch buy the weekend before e.g. I would select wanting to buy ingredients for the upcoming week, and all the ingredients would be aggregated and summarized

Result: Claude asked four questions, each with a recommended answer. It recommended running locally first, using the Claude API for recipe extraction, a share link for friends, and building all five features at once.

Changes and why: I took every recommendation except the Claude API and chose no AI for now. My follow-up was "proceed with the chosen options above, for now, maybe I can input the recipes/ingredients for different meals myself first. But you mentioned websites can be scraped for free?" That led to website import through schema.org data, which needs no AI. Claude then scaffolded the whole app with Next.js and SQLite.

Links: commit 1a9f1b4, course/docs/adr/0001-nextjs-with-local-sqlite.md, course/docs/adr/0004-rule-based-parsing-no-ai.md

## 2. Asking for options before building staples
Date: 2026-11-02
Stage: planning
Tool: Claude Code

Prompt:
> It looks great so far. A few pointers
> 1. What is exactly the friend invite function right now? no need to do anything just tell me
> 2. What is the cost of moving this to an ios app, could we reuse most of what we have
> 3. Most spices and seasoning/oil I would have already, which makes the shopping list gets clogged up right now since they take up quite a bit of space. Can I have a separate tab called "Profile" where I can log the long-standing ingredients such as seasoning, so they don't appear on every shopping list? Before you implement this, propose several ways we can take this into account, and we can settle on an implementation together
> 4. Also, when i save a shopping list, give me the option to edit individual line items (e.g. if i want to swap out an ingredient, delete an ingredient

Result: Claude built line-item editing right away, explained that the share link only works on my laptop with no login, and said the database has to move off my laptop before any iOS route. For staples it proposed several designs to choose from before writing any code.

Changes and why: This was the first time I asked for options before implementation. It worked well, so I kept doing it for every design question afterwards.

Links: commit 1a9f1b4

## 3. Rewriting the staple matching rule
Date: 2026-11-02
Stage: implementation
Tool: Claude Code

Prompt:
> have the matching be more strict, so i should be able to say i have light and dark soy sauce, and if a recipe contains a specific, i can always bypass it as necessary.

Result: Claude made matching stricter, but the prompt did not say what should happen when a recipe names a general ingredient and I have a specific kind.

Changes and why: I rewrote the rule as an example: "for the matching earlier, have it like this: if recipe just says soy sauce, if i have any type that should suffice, but only if it says specifically dark soy sauce and i don't have that, flag it". Giving a concrete case worked better than describing the rule in general terms.

Links: src/lib/staples.ts

## 4. Loose and strict matching for different ingredients
Date: 2026-11-03
Stage: planning
Tool: Claude Code

Prompt:
> * right now, i use more strict matching of keywords for staples, but i think this can sometimes not make sense/work well e.g. salt is the same thing as sea salt? how can we adjust it? because for produce usually a looser matching is okay? whereas for bakery different types of flour does matter, so how can we reconcile this? propose different ways to tackle this
> * when building a list (before list gets saved), can i quickly send off the things i already have to the staples section so it won't need to go into the eventually saved list, such as butter, egg
> * is there a way that the 1st point can actually be reconciled by the 2nd point?

Result: Claude gave five matching options, including loose matching by aisle, a list of ignored words, a per-staple setting, learning from my answers, and asking an AI. It then gave three options for how long "Have it" should last.

Changes and why: I chose "go with option 1 and build D with the presets". That means "Have it" lasts one list, and staples learn Covers from my answers, starting from presets. I asked how the app could learn without AI. Claude explained that it saves my answers as database rows and the code stays fixed. That answer is now part of ADR 0005.

Links: commit 1a9f1b4, course/docs/adr/0005-staples-learn-covers-and-have-it-is-per-list.md

## 5. UI redesign in Claude Code after trying v0
Date: 2026-11-03
Stage: prototyping
Tool: Claude Code

Prompt:
> I currently want to work on iterating on the UI design. I originally experimented with v0 by Vercel, but it hasn't gotten the effect that I want, so I want to just iterate with Claude. So my main concerns are that the current interface is a little bit dull and uninteresting, and I want to mimic the design of Belly, which has a clean and minimalistic design with one main color. So it has white background and most of the text colors are black, but it has an auxiliary dark green color, which acts as the main other color to counteract the white and black. So I want to mimic this approach for my web app, maybe use a burnt orange as the third color other than black and white as the main three colors. And then we can have lighter versions of that main color for specific items, and make the whole webapp more dynamic and interesting.
> as an aside, when did the logo of RG color change to pink, as well as the "shop for next week" card on the Home page

Result: Claude restyled the app with black, white and one accent color. In follow-up prompts I switched the accent to coral (#f25c54), picked a chef hat logo and a character avatar, and centered the nav.

Changes and why: I first tried v0's GitHub import for design work. It did not give the look I wanted, so I dropped it and moved design back into Claude Code. That also keeps all my AI use in one place for grading. Naming a reference app and a three-color rule gave much better results than asking for something "less dull".

Links: commits 9fb9016 and a1bcc7a
