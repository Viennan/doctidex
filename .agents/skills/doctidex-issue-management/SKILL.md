---
name: doctidex-issue-management
description: Create, develop, track, resolve, and archive Doctidex issue directories while preserving their decision history.
---

# Doctidex Issue Management

This is a guide, not a script. Use judgment to keep issue records useful as both work tracking and durable decision context.

## Scope

Use the issue root declared in the [root AGENTS.md](../../../AGENTS.md#start-here). This Skill defines the layout and workflow within that root.

## Issue layout

Each issue is a directory. Use this path relative to the issue root:

```text
{status}/{category}/YYYY-MM-DD-topic-title/
```

Use the date the issue was first proposed and keep the directory name stable as it moves. Every issue contains `proposal.md`. This is the only required file. Use additional documents and headings where they help readers understand the work.

### Statuses

The status path component determines the current status. Keep it as the single source of status.

| Status | Meaning |
| --- | --- |
| `proposed` | The problem and intended change are under discussion. |
| `processing` | The issue is under active design, planning, implementation, or verification within the authorized scope. |
| `implemented` | The change is complete. |
| `rejected` | The proposal was considered and declined. |
| `archived` | A resolved or intentionally closed issue is retained for its decision history. |

### Categories

Choose one category by the issue's primary outcome.

| Category | Use for |
| --- | --- |
| `feature` | A new user- or model-facing capability. |
| `bug-fix` | A correction to behavior that falls short of its intended contract. |
| `refactor-optimize` | Structural, architectural, maintainability, or performance work. |
| `testing` | Test strategy, coverage, or testing infrastructure. |

## Find or create an issue

When a user discusses a change, check the conversation and search the issue tree by content and links, especially when the path or status is unclear. Update the existing issue when it owns the same decision or work.

Create an issue for non-trivial work that changes product behavior, architecture, shared contracts, testing strategy, or repository workflow. Write `proposal.md` around the problem, intended outcome, scope, and meaningful alternatives or risks.

Use [doctidex-issue-proposal](../doctidex-issue-proposal/SKILL.md) while an issue is in `proposed`. Use [doctidex-issue-processing](../doctidex-issue-processing/SKILL.md) after the issue enters `processing`.

## Develop and track

Keep `proposal.md` with the issue directory through its lifecycle. Refine it while the issue is proposed, then preserve its original motivation and accepted intent as work proceeds. Do not repurpose it as a running implementation log.

Move the complete issue directory when its status changes. Preserve the existing documents and repair relative links affected by the move.

Use optional documents when they add useful detail. For example, `design.md` can explain the design and `impl-info.md` can record progress, tests, and verification.

An issue proposal does not by itself authorize implementation. Follow the user's explicit authorization and the applicable task scope when moving into substantive work. Keep the issue status and implementation notes aligned with what the user has authorized and what has actually happened.

The processing workflow is ordered. Complete and review the solution design before beginning implementation. Implementation authorization does not make the issue `implemented`.

## Resolve and archive

Complete and verify the work, then record the outcome, verification, and completion time when relevant. By default, present the verified result to the user and request approval before moving the issue to `implemented`. Keep the issue in `processing` while approval is pending. Proceed with the completion workflow if the user has already authorized this status change. After approval, use [doctidex-doc-maintenance](../doctidex-doc-maintenance/SKILL.md) to synchronize affected documentation, then move the issue directory to `implemented`. If documentation synchronization exposes a substantive design or behavior gap, return to processing design before closing the issue.

Move a declined proposal to `rejected` and record the reason in `proposal.md` or in an optional document such as `reject-reason.md`.

When archiving a resolved or intentionally closed issue, move it to `archived` with its accumulated documents.

## Relationships and review

Link issues when one decision directly depends on or supersedes another. Use relative links to issue documents and update affected links when directories move. Do not create a central issue index; search the status and category tree.

Before handoff, verify that:

- the complete issue directory is under the correct status and category;
- `proposal.md` remains present and readable;
- optional records describe work that actually occurred;
- the issue status agrees with its completed, rejected, or in-progress state;
- issue links still resolve and direct dependencies are kept current.
