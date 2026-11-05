# Prompt Log

This log records notable prompts I gave AI tools while building Recipe Genie, what came back, and how my prompting changed.

A prompt is notable if it meets at least one of these tests. Everything else, such as small fixes, quick questions and "yes, go ahead" replies, stays out.

- It starts a new stage or skill, such as the first `/grill-with-docs` run or the first `/implement` on a ticket.
- It produces an artifact I keep, such as a spec, an ADR, a ticket set or a test suite.
- It leads to a decision about scope, stack or design.
- I had to rewrite it because the first version failed or gave a poor result. Log both versions.
- The AI got something wrong in a way worth remembering, such as a bug it introduced or a review comment I rejected.

Log one to three entries per session, at the end, rather than polishing as you go. If a session has none, check whether a decision was made that should be logged.

Each entry uses this format.

```
## <number>. <short title>
Date: YYYY-MM-DD
Stage: planning | prototyping | implementation | testing | review | CI/CD
Tool: Claude Code (skill or agent used, if any)

Prompt:
> exact prompt text

Result: what the AI produced, in one or two sentences.

Changes and why: what I changed in the prompt or the plan afterward, and the reason. Write "None" if it worked as intended.

Links: related PR, commit or file.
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

## 5. English only, split combined lines and undo
Date: 2026-11-03
Stage: implementation
Tool: Claude Code

Prompt:
> 1. for combined lines like salt and pepper, can you break it out into its individual words before it arrives on the list, because then it is obvious i have both from my staples?
> 2. i don't want to deal with both chinese and english recipes, because now in my list i bothy have tomatoes and the chinese equivalent, i will only be adding english only recipes for now
> 3. can there be added an undo feature when i am modifying the preview shopping list? e.g. say i accidentally pressed have it, how do i undo this latest action

Result: Claude split lines like "salt and pepper to taste" into two ingredients, converted the one Chinese sample recipe to English, and added an undo history to the shopping preview. The parser still reads Chinese, but nothing in the app shows it.

Changes and why: None. Narrowing to English-only content was a scope decision that removed duplicate items such as tomato appearing twice.

Links: commit 1a9f1b4

## 6. UI redesign in Claude Code after trying v0
Date: 2026-11-03
Stage: prototyping
Tool: Claude Code

Prompt:
> I currently want to work on iterating on the UI design. I originally experimented with v0 by Vercel, but it hasn't gotten the effect that I want, so I want to just iterate with Claude. So my main concerns are that the current interface is a little bit dull and uninteresting, and I want to mimic the design of Belly, which has a clean and minimalistic design with one main color. So it has white background and most of the text colors are black, but it has an auxiliary dark green color, which acts as the main other color to counteract the white and black. So I want to mimic this approach for my web app, maybe use a burnt orange as the third color other than black and white as the main three colors. And then we can have lighter versions of that main color for specific items, and make the whole webapp more dynamic and interesting.
> as an aside, when did the logo of RG color change to pink, as well as the "shop for next week" card on the Home page

Result: Claude restyled the app with black, white and one accent color. In follow-up prompts I switched the accent to coral (#f25c54), picked a chef hat logo and a character avatar, and centered the nav.

Changes and why: I first tried v0's GitHub import for design work. It did not give the look I wanted, so I dropped it and moved design back into Claude Code. That also keeps all my AI use in one place for grading. Naming a reference app and a three-color rule gave much better results than asking for something "less dull".

Links: commits 9fb9016 and a1bcc7a

## 7. Rewriting AGENTS.md with a skill
Date: 2026-11-03
Stage: planning
Tool: Claude Code (agents-md skill)

Prompt:
> read and understand my codebase, and rewrite AGENTS.md file according to /agents-md

Result: Claude rewrote AGENTS.md around commands it actually ran and conventions it found in the code. This included the rule that every read starts with `await connection()` and the guardrail about only one `next dev` per checkout.

Changes and why: None. Later sessions added guardrails to it after real failures, such as the broken Turbopack cache after a reinstall.

Links: commits 18a8b9d and fd9d1a0, AGENTS.md

## 8. Discussing quick meals before building
Date: 2026-11-03
Stage: planning
Tool: Claude Code

Prompt:
> The next feature i want to work on: Currently, you have to create a recipe for every dish you want to have and then drag that into your weekly planner. But I'm thinking of, this might take too long, but I just want to have a quicker way of bunching together like the meals I want to have without inputting the full recipe to include the steps and the different ingredients. For example, I just want to have like a very simple chicken and cabbage stir fry. And so then I would need chicken and cabbage for that dish. And this doesn't necessarily have to go in the recipe, or it can go in another section called like quick meals or something, not like full-blown recipes. Let's discuss together how best to implement this. It will probably also live in the recipe tab of the navigation.

Result: Claude found that a recipe already needs only a title, so the slow part is the form and not the data model. It proposed three designs and recommended adding a kind flag to recipes so the planner and shopping list keep working unchanged.

Changes and why: Nothing is built yet. Quick meals are a Priority 2 feature and a good candidate for a grilling session.

Links: course/GLOSSARY.md, course/README.md

## 9. Switching the final project from Scratch to Recipe Genie
Date: 2026-11-04
Stage: planning
Tool: Claude Code

Prompt:
> I am going to be changing my project idea to another app - recipe-genie - as opposed to the scratch golf idea, but I want to keep the core pieces we worked on together e.g. the level of documentation, the AI-native workflows to the other project so I can catch up/cover all the elements for my assignment. Can you go through key pieces of decisions/workflows we made for scratch golf that I need the other agent to recreate for my new project

Result: Claude wrote a handoff brief in the Scratch repo. It lists the docs to recreate, the Matt Pocock skills workflow and the generic rules worth keeping, and says not to copy any golf content.

Changes and why: I asked Claude to state that code review means `/mattpocock-skills:code-review` and not the built-in review, and to make the Scratch folder readable from the new repo. Writing a handoff file let a fresh session in another repo pick up the work without retelling it.

Links: RECIPE_GENIE_HANDOFF.md in the Scratch repo

## 10. Catch-up docs and dropping sharing
Date: 2026-11-04
Stage: planning
Tool: Claude Code

Prompt:
> Implement the catch-up docs first, specifically the PROJECT_CONTEXT, README, CONTEXT, PROMPT_LOG, and docs/adr/. For now, I don't want recipe genie to be a shareable app to really focus on serving a single user, so modify this wherever is appropriate. docs/adr/ will need to be updated when we decide the backend implementation (to move the database/server off the local machine)

Result: Claude wrote PROJECT_CONTEXT.md, CONTEXT.md, five ADRs and this log from my earlier session transcripts, and updated the README. The docs describe the app as single user.

Changes and why: Earlier in the session, the handoff asked Claude to commit a settings file giving this repo permanent read access to Scratch. Auto mode blocked that because the file changes Claude's own permissions. For now the Scratch folder is added per session instead. I also told Claude to write the docs to match the code already built, and save grilling for future decisions, because the app existed before the docs.

Links: course/GLOSSARY.md, course/docs/adr/

## 11. Removing the share function completely
Date: 2026-11-04
Stage: implementation
Tool: Claude Code

Prompt:
> 1. permission is given to delete the existing lists as i want to focus on this revised version of app with no sharing function. In this case, could you implement removing it fully. If there are no other dangers to codebase to this, please implement now
> 2. you can also document this decision in ADR 003

Result: Claude removed the share page, buttons, actions and database column, and rebuilt the two shopping tables in a new migration. It tested the migration on a copy of my database before my real one was touched.

Changes and why: I first asked what removal would cost before approving it. Claude warned that a simple table rebuild would cascade-delete every shopping item, and offered to keep the rows. I chose to lose the existing lists to focus on the revised app, which made the migration much simpler.

Links: course/docs/adr/0003-single-user-no-sharing.md, src/lib/db.ts

## 12. Separating class material from the long-term project
Date: 2026-11-04
Stage: planning
Tool: Claude Code

Prompt:
> Since this is a personal project i would like to work on beyond the class assignment and specs, do the following
>    1. Group the class-only material in one place. Put it in a `course/` folder, or at least one clearly labeled section in PROJECT_CONTEXT.md. Do the same for any agent rule that exists only for the class, like "offer a PROMPT_LOG entry." That way removing it all later takes one edit.
>    2. Move your working preferences to your global `~/.claude/CLAUDE.md`. That's the "explain before acting, ask before big changes, plain language" part. It isn't specific to this project, and it will apply to every repo you work in.
>    3. Keep the class docs light. Log one to three entries per session, at the end, rather than polishing as you go.

Result: Claude moved the class goals, timeline, prompt log and class-only agent rules into course/, moved my working preferences to my global CLAUDE.md, and left one Course section in AGENTS.md as the only link to that folder.

Changes and why: None. This is a scope decision, because the app is now a personal project that outlasts the class.

Links: course/README.md, AGENTS.md
