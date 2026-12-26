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

## Test environment isolation

Apply this boundary from TypeScript unit tests through end-to-end alpha acceptance, including manual runs. Allocate a dedicated directory under the repository's Git-ignored `.tmp/` for every run or test that writes files or has other side effects. Keep all writable workspaces, repositories, configuration, caches, temporary files, and output that the test creates inside that directory. Give concurrent tests separate directories unless shared state is part of the case. Pure tests can run without a fixture directory.

Tests, build scripts, and development tools can share the project's installed dependencies in the root `node_modules/`. A test that exercises package installation uses a fixture-local installation target.

Pass an explicit, fixture-local `DOCTIDEX_HOME` to every test or child process that runs Doctidex. Replace any inherited value. Use fixture-local home, configuration, and temporary paths for tools that consult them. Scope environment overrides to the test or its subprocesses. Use test-owned services or fixtures when needed and keep the real home directory, global tool configuration, installed software, and external services untouched.

Exercise default home-path resolution with an injected test home in a test that performs no writes. Keep the explicit `DOCTIDEX_HOME` override for tests that run the CLI against the filesystem.

Use reusable TypeScript fixture helpers when setup is complex. Keep the fixture boundary in shared test setup so a new test or alpha scenario uses the same isolation, and update the setup and this guidance together as the test facilities evolve.

## Quality and completion

Keep implementation and tests readable. Remove temporary duplication introduced during phased work. Run the project's formatting, type-checking, linting, and test commands that apply to the changed surface. Record the commands and results in the issue implementation record.

Do not treat passing tests as permission to change the design or move the issue to `implemented`. Design changes return to the processing Skill, and implemented status follows user confirmation.
