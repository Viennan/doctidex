# Doctidex Repository Guide

## Project

Doctidex v3 is a fresh design and TypeScript implementation of Doctidex's repository navigation and knowledge-structure product. The v2 snapshot in [v2-reference](v2-reference/) is historical context. It does not define v3 requirements unless the user explicitly asks to preserve or compare a v2 behavior.

## Agent guidance

Every nested `AGENTS.md` extends this file within its directory scope. Read every `AGENTS.md` on the path before working in that scope. Prefer a flat hierarchy of three levels or fewer, counting the root as level one, and keep the total number of `AGENTS.md` files small. Add a nested file when its scope-specific guidance materially improves organization, local guidance, or on-demand context loading. This is a preference rather than a limit, so use deeper levels when they make the guidance clearer and more usable.

## Start here

- For a non-trivial change, use [doctidex-issue-management](.agents/skills/doctidex-issue-management/SKILL.md). The issue root is [`issues/`](issues/).
- While an issue is `proposed`, use [doctidex-issue-proposal](.agents/skills/doctidex-issue-proposal/SKILL.md) to normalize the original request, analyze feasibility and impact, and obtain direction confirmation before processing.
- While an issue is `processing`, use [doctidex-issue-processing](.agents/skills/doctidex-issue-processing/SKILL.md) to complete solution design before requesting implementation authorization. If the work changes a domain concept, also use [doctidex-domain-language](.agents/skills/doctidex-domain-language/SKILL.md).
- For authorized TypeScript implementation or tests under `src/`, follow [doctidex-code-development](.agents/skills/doctidex-code-development/SKILL.md). For documents under `docs/`, follow [doctidex-doc-maintenance](.agents/skills/doctidex-doc-maintenance/SKILL.md).
- Before running a check that writes files or changes state, including manual alpha acceptance, follow the [test isolation rules](.agents/skills/doctidex-code-development/SKILL.md#test-environment-isolation) regardless of where the check is defined.
- Before creating, editing, moving, or deleting any `AGENTS.md` or any repository Skill whose directory name starts with `doctidex-`, follow [doctidex-scaffolding-builder](.agents/skills/doctidex-scaffolding-builder/SKILL.md). This skill governs its own maintenance as well as the rest of the repository's agent scaffolding.
- When a user correction or an observed tool result provides concrete evidence that repository guidance caused a misunderstanding, use [doctidex-scaffolding-builder](.agents/skills/doctidex-scaffolding-builder/SKILL.md) to inspect and improve the affected guidance.

## Directory structure

```text
.
├── AGENTS.md
├── docs/
│   ├── AGENTS.md
│   ├── design/         # Current architecture and design guidance.
│   ├── dev/            # Development guidance.
│   └── user/           # User guides and cookbooks.
├── issues/             # Issue records.
├── src/
│   └── AGENTS.md
└── v2-reference/       # Temporary historical reference for v3 design.
```
