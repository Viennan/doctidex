# Implementation Record

Completed on 2026-12-22.

Added the root repository guide, the scoped issue guide, `doctidex-scaffolding-builder`, `doctidex-issue-management`, and the issue directory format reference. The issue management workflow now uses `proposed`, `processing`, `implemented`, `rejected`, and `archived`, with `feature`, `bug-fix`, `refactor-optimize`, and `testing` categories.

Read the v2 scaffolding from the original repository commit with `git show` before writing the v3 versions. The old v2 scaffolding remains outside the active v3 guidance tree.

Verification confirmed that issue states and categories agree across the root directory diagram and issue README, Skill links resolve by their relative paths, old v2 paths are not presented as active v3 requirements, and `git diff --check` passes.

## Scaffolding hierarchy refinement

On 2026-12-22, the root guide and scaffolding builder were updated to prefer a flat hierarchy of three levels or fewer, counting the root, and a small number of `AGENTS.md` files. These are preferences, not limits. A nested guide is warranted when it materially improves local organization, guidance, or on-demand loading, and deeper levels remain available when they improve clarity or usability.

## Issue Skill consolidation

Moved the issue tree to the repository root and consolidated its directory format, categories, statuses, and workflow in [doctidex-issue-management](../../../../.agents/skills/doctidex-issue-management/SKILL.md). The root guide declares the storage location and routes issue work to the Skill.
