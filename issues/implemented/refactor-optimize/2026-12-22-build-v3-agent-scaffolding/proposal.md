# Build the v3 Agent Scaffolding

## Problem

Doctidex v3 starts from a clean repository baseline. It needs agent guidance that supports a new TypeScript implementation, keeps reusable workflows discoverable, and does not inherit v2 issue lifecycle assumptions.

## Proposal

Create a concise root `AGENTS.md`, retain nested scope-specific `AGENTS.md` guidance, and add a self-maintaining scaffolding Skill for every repository `AGENTS.md` and every `doctidex-` Skill. Add an issue-management Skill and define issue directories with the requested statuses, categories, persistent proposal document, and optional accumulated work records.

## Acceptance criteria

- Managed scaffolding is written in English.
- The root guide strongly routes scaffolding changes and evidence-led corrections to its maintenance Skill.
- Nested `AGENTS.md` files extend parent guidance and keep local instructions within scope.
- Skill triggers add local selection context beyond each Skill description.
- Issue records are directories under the agreed status and category paths.
- `proposal.md` travels with each issue, while other documents remain optional.
