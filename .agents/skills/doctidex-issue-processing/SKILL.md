---
name: doctidex-issue-processing
description: Develop and implement a confirmed issue through solution design, authorized realization, verification, and implementation records. Use during the processing issue status.
---

# Doctidex Issue Processing

This is a guide, not a script. Use it to move a confirmed issue from solution design to an authorized implementation while keeping design semantics and implementation evidence aligned.

## Scope

This Skill applies to an issue under the `processing` status. Read its `proposal.md` and any existing processing records before changing the design or implementation. Use [doctidex-domain-language](../doctidex-domain-language/SKILL.md) whenever the issue introduces or changes a domain concept or term.

## Solution design

Begin with a detailed solution design. Describe how the solution resolves the problem, the responsibilities and relationships of its parts, important state transitions, boundaries, failure semantics, and representative cases. The design should be understandable and reviewable like an algorithm design. It may include concise code-like examples when they make a core idea clearer.

Keep the design above premature implementation detail. Do not let current class names, file layouts, framework conventions, or language idioms decide semantics that belong to the design. Identify the affected user surface, architecture, code, tests, and documents.

When the design adds or changes a domain model, define every new or changed term precisely. State identity, lifecycle, ownership, relationships, invariants, and observable meaning without ambiguity. Use the same terms in the issue, design documents, code, tests, and user documentation.

Record the design in an issue document such as `design.md`. Keep `proposal.md` as the record of the original request and proposal-stage reasoning.

## Implementation authorization

By default, stop after the design is complete and reviewed. Present the design to the user and request authorization before beginning implementation. A user's explicit authorization to implement the confirmed design satisfies this boundary and should be recorded in the issue's implementation record.

If the user requests a change before implementation starts, return to solution design, revise the design, and request review again before implementation. If implementation reveals a design gap or the user requests a change after implementation has started, pause the affected implementation, return to the design, record the impact, and obtain review and authorization for the revised design before continuing.

## Solution implementation

Implement only the authorized design. Use [doctidex-code-development](../doctidex-code-development/SKILL.md) for TypeScript implementation and TDD. Use [doctidex-doc-maintenance](../doctidex-doc-maintenance/SKILL.md) when the implementation changes current user or design documentation.

Record implementation phases, important decisions, changed surfaces, verification, tests, and difficult or counterintuitive implementation details in an issue document such as `impl-info.md`. Explain implementation choices that are not obvious from the design, analogous to documenting how an algorithm is realized.

Implementation completion does not change the issue to `implemented`. Keep the issue in `processing` until the user confirms the completed result under the issue-management authorization rule.

## Review

Before handoff, verify that:

- the design explains solution semantics without being an implementation dump;
- domain model changes are precise and use consistent terms;
- implementation started only after authorization or an explicit user instruction;
- changes made after feedback returned through design first;
- implementation records include verification and non-obvious choices;
- the issue remains `processing` until implemented-status authorization is obtained.
