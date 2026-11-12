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

## 6. Turning the review routine into a skill
Date: 2026-11-05
Stage: review
Tool: Claude Code (review-loop skill, written in this session)

Prompt:
> In the future, after you run code review and have identified follow ups, proceed with fixing the items and iterating on the review until the checks suffice. Call this skill review-loop, which consists of running code review multiple rounds until all checks are satisfied and only gets back to me with any decisions needed to run by me or manual tests needed with explicit features to test for listed out. The test should be the smallest possible that tests for all actual new changes.

Earlier version:
> commit and open PR, from now on, look for the corresponding issue to the PR (for this it would be feat: postgres/move database), confirm with me if not sure to associate it. If no issue with the code review, merge it, if it is a major feature change, prompt me to test it out manually before merging

Result: Claude wrote the skill and ran it on PR #10 for three rounds until both reviewers had no findings. Round two caught a bug from Claude's own round one fix, but the cycle was slow.

Changes and why: Before this, each PR depended on one long instruction and a stop at the first review finding. Naming the routine as a skill made it reusable, and limiting what comes back to me to decisions and a smallest manual test kept my attention on the parts only I can do.

Links: PR #10, ~/.claude/skills/review-loop/SKILL.md

## 7. Sizing the PR cycle to the change
Date: 2026-11-05
Stage: review
Tool: Claude Code (pr-helper and review-loop skills, written in this session)

Prompt:
> For tackling PRs, I want to first create a new subagent called PR-helper that tackles the whole cycle of digesting a PR, understanding my requirements, implementing changes, doing code review. Specific steps include
>
> 1. Understand what I am asking for - I will either point you to an issue or a change I want to implement with some context. If not enough information is given or if there is any ambiguity, ask me any clarification questions
> 2. Deliberating implementation - If it is a lengthy feature, use the grilling skill, and if we are debating different tradeoffs, use the tradeoffs skill
> 3. Implement changes - implement the smallest code changes to fulfill my task, do NOT touch unnecessary files and make changes I did not ask
> 4. Code review - use review-loop skill. But first, I want to tweak a few things to existing setup because the cycle now is too lengthy and does not make sense for PRs of different types
>    1. Going forward, code review should match the size and risk of each PR:
>       * Docs or small fixes: run tests, lint and type check, with no reviewers.
>       * Normal features: one reviewer covers Standards and Spec together, followed by a quick check of the fixes.
>       * Risky changes (database, login, private data): two separate reviewers, for at most two rounds.
> Three rules apply to all of them:
>       * Fix only real problems: that means bugs, security issues and broken rules. Style concerns are ignored, and rare edge cases get one line in the PR description.
>       * Re-check only the fixes: later rounds look at what changed, not the whole PR.
>       * Test only what's needed: custom testing is only for risky changes, and major features still get your short manual test.
> `CODING_STANDARDS.md` stays as the reviewer's checklist, but gets trimmed to rules a reviewer can't work out alone.
> 5. New bugs documentation - during the code implementation/reviewing process, if you find any new bugs, such as the other slow saves and lost "have it" state, can you create new issues for the ones that matter

Follow-up:
> does not have to be a subagent, can live as a skill or whatever structure you see fit

Result: Claude checked the docs and found that a subagent cannot ask me questions directly. After my follow-up it built pr-helper as a skill instead, resized review-loop into three review sizes, and trimmed the coding standards.

Changes and why: I noticed the review cycle was too long for small PRs, so I changed the process rather than asking for one faster run. Setting review depth by risk and limiting fixes to real problems made my instructions fit different PR types. Leaving the structure open also let Claude choose a form that could do what I asked.

Links: PR #10, PR #11, ~/.claude/skills/pr-helper/SKILL.md, ~/.claude/skills/review-loop/SKILL.md, CODING_STANDARDS.md

## 8. Testing a proposed fix on real pages before building it
Date: 2026-11-09
Stage: testing
Tool: Claude Code (pr-helper, review-loop)

Prompt:
> can you first test the proposed fix on a larger sample of websites barring sites like Allrecipes that block readers outright?

Earlier version:
> when testing it on the backend with this proposed solution, are you able to get the recipe?

Result: Claude ran the old and fixed parsers on 36 pages from 12 recipe sites without touching the app. The fix read all 36, up from 33, and changed nothing on pages that already worked. The same run showed that category guessing was often wrong, which became its own issue.

Changes and why: Before, I approved a proposed fix and then tested the finished PR. This time I asked for the fix to be proven on one real page and then on a wider sample before any code went in. That confirmed the fix was safe, found a second bug early, and let me ask for minimal testing on the PR itself.

Links: PR #35, issue #34, issue #37

## 9. Reorganizing code review around cost
Date: 2026-11-09
Stage: review
Tool: Claude Code (pr-helper, review-loop)

Prompt:
> what is your suggestion to organize all of this? I want the most bang for my buck, so want to keep code review process compact, and scales when the situations calls for it. Want to reduce tokens being burnt without minimizing on code quality

Result: Claude proposed moving tests, lint and typecheck into a pre-commit hook and GitHub Actions, which cost no tokens, and spending AI review only where risk is higher. After a few rounds of questions, it built the hook and CI in PR #38 and updated the review-loop and pr-helper skills.

Changes and why: Before, I added review steps one at a time as I learned about them. This time I stated the goal and the limit, which were quality at the lowest token cost, and asked for a structure. Then I adjusted one piece, using medium review for Risky and high only for login or user data scoping. Questioning each part before approving it also showed me which checks overlapped and which caught different problems.

Links: PR #38, ~/.claude/skills/review-loop/SKILL.md, ~/.claude/skills/pr-helper/SKILL.md

## 10. A leaked key turned into a guardrail
Date: 2026-11-11
Stage: testing
Tool: Claude Code (pr-helper, review-loop)

Prompt:
> Yes, add the rule

This answered Claude's question, "Add an AGENTS.md rule to never load .env.local through the shell?"

Result: While checking the new translation prompt against the real API, Claude loaded `.env.local` with the shell's `source` command. One line had a space after the `=`, so the shell printed the API key in its error and the key ended up in the session transcript. Claude reported it, recommended rotating the key, and switched to `node --env-file`.

Changes and why: Before, nothing in my instructions said how agents should read secrets, so each session could repeat the mistake. The fix now lives as a rule in AGENTS.md, where every future session reads it, instead of depending on Claude remembering this session. It also showed me that a live API check, which I like as extra proof, is a step where secrets are handled and needs its own guardrail.

Links: PR #44, AGENTS.md

## 11. Agreeing on shared names before more changes
Date: 2026-11-12
Stage: planning
Tool: Claude Code (pr-helper, review-loop)

Prompt:
> Let us establish a common vocabulary set for key terms in the app so in the future, we know that we are talking about the same things. Here are some ones I have thought of specifically related to the Recipes tab, but let us come up with a list of important key words relating to fundamental user flows. Open up a new PR focused on docs
>
> * the recipe gallery - this is the page that comes up when i click on the Recipes tab
> * individual recipe CARDS within the gallery - still on the same page, but just what I can see on the individual cards
> * recipe details - this is the detailed card with information about the recipe when I click into an actually recipe

Result: Claude read the pages and components, then wrote a glossary of about 50 terms grouped by flow. Each term describes what is on screen and gives its name in the code where that differs, such as the gallery being `RecipeLibrary`. Checking each definition against the code also turned up a planner bug, filed as issue #66.

Changes and why: Before, I described screens in whatever words came to mind, and Claude had to guess which part of the app I meant. This time I seeded a few names myself and asked for a shared list before asking for more changes. The list now lives in docs/glossary.md, and AGENTS.md points every session to it, so later prompts can be shorter and still precise.

Links: PR #65, issue #60, docs/glossary.md
