# Course AGENTS.md

These rules add to the root AGENTS.md while this repo is a CS146S class project.

## Read before starting

- `course/README.md`: class requirements, current status and priorities.
- `course/GLOSSARY.md`: domain terms. Use them in code and docs, and avoid the synonyms it lists.
- `course/docs/adr/`: past decisions and why they were made. Check here before changing the stack, data access or scope, and flag any conflict.
- `course/CODING_STANDARDS.md`: what code review checks, including the security rules.

## Doc locations for skills

Skills assume `GLOSSARY.md` and `docs/adr/` at the repo root. In this repo they live in `course/`. Read and write them there, and never create a root `GLOSSARY.md` or `docs/adr/`. Number new ADRs from the highest in `course/docs/adr/`. Any setup output, such as `docs/agents/` or an `## Agent skills` block, also goes in `course/`.

## Workflow

Make one change per branch and open a PR against `main`. Every change gets an AI review before merging.

Matt Pocock's skills are installed with `claude plugin install mattpocock-skills@claude-plugins-official`.

1. Run `/setup-matt-pocock-skills` once, with GitHub Issues as the tracker.
2. Use `/grill-with-docs` for new product decisions, such as quick meals and hosting. Ask product questions before stack questions, and give me room to push back.
3. Run `/to-spec` and then `/to-tickets` in the same session to break work into small tickets.
4. Build one ticket at a time with `/implement`, which drives `/tdd` and ends with code review. Clear context between tickets.
5. Write the PR description with `/pr`.
6. As needed, use `/research` for technical decisions, `/diagnosing-bugs` for stubborn bugs and `/retro` after sessions that went badly.

To understand generated code, use the Explore agent, `/teach` and `/improve-codebase-architecture`. Skip `/wayfinder`, `/implement-spec` and `/triage` for now.

Code review always means `/mattpocock-skills:code-review`, which checks a diff against `course/CODING_STANDARDS.md` and the originating issue. Claude Code's built-in `/code-review` only hunts for bugs, so use the full name and run the built-in one only as an extra pass.

## Class work

Keep class work light. At the end of a session, offer one to three `course/PROMPT_LOG.md` entries for that session, using the tests and format in that file. Don't log or polish entries as you go.

Class deliverables, such as write-ups and backlog screenshots, go in `course/assignments/`.
