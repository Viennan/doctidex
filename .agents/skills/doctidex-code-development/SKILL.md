---
name: doctidex-code-development
description: Implement authorized Doctidex designs in TypeScript with test-driven development, organized tests, readable test intent, and end-to-end coverage where practical.
---

# Doctidex Code Development

This is a guide, not a script. Use it after an issue's solution design has been authorized for implementation.

## Design authority and domain language

Read the issue proposal, solution design, and applicable [DDD language guidance](../doctidex-domain-language/SKILL.md) before writing code. Implement design semantics rather than preserving internal conventions that no longer fit. If code exposes a missing or contradictory design fact, pause implementation and return to [doctidex-issue-processing](../doctidex-issue-processing/SKILL.md).

Use TypeScript types, names, and module boundaries that express the shared domain language. Keep public interfaces explicit. Avoid compatibility branches for obsolete internal contracts. Update affected call sites together when an internal design changes.

## Test-driven development

Use TDD. Derive tests from the requirements and design before relying on the current implementation. Start with normal user-facing cases, then add proportionate robustness cases for expected failures, invalid input, boundaries, and state recovery. Cover every public interface through its normal entry point.

Prefer end-to-end tests that observe the user-visible result and durable effects. Use integration tests for meaningful boundaries. Use a narrow unit or mock-based test only when a core mechanism cannot be reached through a realistic end-to-end path, and record that reason.

## Test organization and intent

Classify tests by design architecture, product feature, and module. Keep related test entries in one file or directory. When a file or directory becomes too large to review, split it into smaller files within the same classification directory.

Before adding a test, search the existing test tree for equivalent coverage and extend the existing entry when it expresses the same behavior. Maintain a lightweight search or navigation mechanism when the test inventory grows enough that discovery or duplicate detection becomes difficult.

Every test entry has a human-readable comment describing the behavior or risk it verifies and why that test belongs at its level. The comment should make the test's purpose reviewable without reading the implementation. Keep test names specific and consistent with the shared domain language.

## Quality and completion

Keep implementation and tests readable. Remove temporary duplication introduced during phased work. Run the project's formatting, type-checking, linting, and test commands that apply to the changed surface. Record the commands and results in the issue implementation record.

Do not treat passing tests as permission to change the design or move the issue to `implemented`. Design changes return to the processing Skill, and implemented status follows user confirmation.
