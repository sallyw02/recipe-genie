# Course material

Everything that exists only for CS146S: The Modern Software Developer (Stanford, fall 2026) lives in this folder. Recipe Genie is my solo final project for the class, and I plan to keep working on it afterwards. To remove the course layer, delete this folder and the Course section in the root AGENTS.md.

## What the class asks for

The project is graded on the working product and on how I use AI tools across the lifecycle, covering prototyping, planning, code generation, testing, review and CI/CD. I need to keep a log of real prompts showing how my prompting changed, and every change goes through a PR with AI review.

## Timeline

The Alpha Release and Task Backlog is due Thursday, November 5, 2026. The final project targets late November 2026.

I switched my final project from Scratch, a CRM for golf coaches, to Recipe Genie on November 4, 2026.

## The product

I save recipes from Instagram, RedNote, food blogs and PDFs, and they end up scattered across apps and screenshots. Working out what to buy for the week is slow, and the list fills with spices and oils I already have. Recipe Genie serves me as its only user. I plan meals a week ahead and do one batch shop before the week starts.

## Status and priorities

Recipes, the meal planner, shopping lists and staples are built, with unit tests for the parsing, matching and date logic. Sharing has been removed.

Next is the Alpha Release and backlog. After that, these are the priorities until they move to the backlog.

1. Quick meals. A faster way to plan a simple dish with only a title and a few ingredients. The recommended design is a recipe with a kind flag, so the planner and shopping list keep working unchanged.
2. Move off my laptop. Hosting is not decided, and ADR 0001 will be superseded when it is.

Stretch goals are using the app from my phone's home screen once it is hosted, and better import from Instagram, RedNote and PDFs. That import would need a new decision, because the current rule is no AI in the product.

End-to-end testing, CI, an automated GitHub review tool and hosting are not decided yet.
