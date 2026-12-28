# Solution Design

## Processing model

The issue lifecycle remains path-based. A `proposed` issue uses the proposal Skill to preserve the original request, normalize it into a structured problem, assess feasibility and impact, identify conflicts, and consider materially different alternatives without performing detailed solution design. The default exit from proposal is user confirmation of the direction.

Once an issue is `processing`, the issue-processing Skill imposes an ordered boundary. Solution design comes first and explains responsibilities, relationships, state transitions, failure semantics, representative cases, and domain model changes at an algorithm-like level. Implementation follows only after user authorization. A change request before or after implementation returns through solution design so the design remains the reviewed authority.

Implementation remains in `processing` after code and tests complete. The existing issue-management rule requests user approval before moving the issue to `implemented`. After that approval, synchronize affected documentation, then move the issue directory to `implemented`. This makes final documentation part of the completion boundary.

## Skill boundaries

- `doctidex-issue-proposal` owns proposal-stage normalization, feasibility and impact analysis, conflict detection, alternative analysis, and direction confirmation.
- `doctidex-issue-processing` owns processing-stage design, the design-to-implementation authorization boundary, implementation records, and return-to-design handling.
- `doctidex-code-development` owns TypeScript implementation, TDD, test classification, readable test-purpose comments, duplicate avoidance, and end-to-end preference.
- `doctidex-doc-maintenance` owns the `docs/` tree, user and design documentation responsibilities, current-state wording, and post-implementation synchronization.
- `doctidex-domain-language` owns the shared DDD vocabulary and precise model definitions across issues, docs, code, and tests.

`doctidex-issue-management` remains the lifecycle and directory authority. The root `AGENTS.md` routes issue work to it. `docs/AGENTS.md` routes document work, and `src/AGENTS.md` routes source and test work. These are the only new scoped guides because they materially improve on-demand routing without adding a deeper hierarchy.

## Documentation model

`docs/user/` contains prerequisites, installation, invocation, parameters, behavior, errors, and cookbooks. `docs/design/` contains current architecture, domain model, and design constraints with links to representative implementation anchors. `docs/dev/` contains development-facing guidance. Issue records retain decision rationale and trajectory.

Proposed and processing work may leave current docs temporarily behind while design and implementation change. User confirmation of `implemented` requires synchronization of affected user, design, and development docs with the shipped behavior and final domain language.

## Domain model rule

Every new or changed domain concept receives a precise definition of identity, lifecycle, ownership, relationships, invariants, and observable responsibilities. The same term is used in issue records, design docs, user docs, TypeScript types and APIs, tests, and test-purpose comments. Storage and framework representations remain distinct from domain semantics.

## Testing model

Tests are derived from requirements and design through TDD. They are classified by architecture, feature, and module. Related entries stay together and may be split into files in the same directory when reviewability requires it. Each entry has a human-readable purpose comment. Search-based duplicate avoidance and a lightweight navigation mechanism are expected as the inventory grows. End-to-end tests are preferred for public behavior, with narrow lower-level tests reserved for mechanisms that realistic end-to-end paths cannot reach.
