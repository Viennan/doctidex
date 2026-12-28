---
name: doctidex-doc-maintenance
description: Maintain the root README, Doctidex documentation, and the bundled Skill's guidance and links.
---

# Doctidex Documentation Maintenance

This guide covers the root `README.md`, `docs/`, and the product guidance in `src/bundled-skill/`.

## Organization

Treat `docs/` as the detailed reference for Doctidex. Give each behavior or concept one authoritative explanation and link to it from other guides. Organize pages around an audience and subject, with an index that routes readers to the appropriate guide.

| Directory | Owns |
| --- | --- |
| `docs/user/` | Installation, onboarding, task-oriented workflows, public command syntax, options, input and output, errors, and recovery. Include the context needed to use a feature on the user-facing page. |
| `docs/design/` | The workspace and scaffolding models, terminology, ownership, formats, architecture, invariants, and failure semantics. Use [doctidex-domain-language](../doctidex-domain-language/SKILL.md) for definitions. |
| `docs/dev/` | Contributor setup, source mappings, verification, build, and packaging. Link from source mappings to the relevant design concept and representative implementation. |

Use the official documentation of comparable tools, such as Node.js or npm, to inform page structure and depth. Write cohesive sections around concepts or workflows. Use tables for option lookup and comparisons, numbered steps for a procedure, and examples where they clarify behavior. Reserve question-and-answer treatment for a focused troubleshooting need.

## Root README

The root README is the entry point on GitHub and the npm package page. Introduce the product's purpose, prerequisites, installation, and a short quick start. Link to the authoritative guides for detailed workflows and behavior. Use hosted links for guides that are outside the npm archive.

Review the README when a change affects product scope, supported platforms or prerequisites, package identity, release channels, quick-start commands, documentation links, or the license. Update affected text alongside the canonical documentation. Before publication, verify that the installation command selects the intended channel and that all examples match the version being shipped.

## Authority and synchronization

Issue documents retain the rationale and trajectory of a decision. Non-issue documents state the current user surface and design. Avoid copying issue history into user or design docs.

During `proposed` and `processing`, affected documents may temporarily lag the issue while the design and implementation are being worked out. After the user approves the verified result for `implemented` status, synchronize the root README and other affected documentation before the issue directory moves to `implemented`. The synchronization must reflect shipped behavior and the final domain language.

## Bundled Skill

Introduce both parts of the product in the English `SKILL.md`. Scaffolding organizes agent instructions. External references provide pinned Git knowledge. Explain when to use each, what the CLI handles, and which decisions belong to the workspace. Use the entry point and workflow notes for task selection, the essential next action, and links to the authoritative guides. Keep CLI help focused on invocation and how to find the matching Skill. Keep full command contracts and model details in `docs/`.

Write for an agent in a consumer workspace. Define mechanisms and unfamiliar terms within the bundle, including practices adapted from this repository. Workspace names, languages, tool locations, and maintenance authorization can vary. Keep the [local builder template](../../../src/bundled-skill/scaffolding-builder-template.md) usable after copying and adapting it. Use the [scaffolding model](../../../docs/design/scaffolding.md) for scoped `AGENTS.md` inheritance, placement and reuse of instructions, a collision-checked prefix for managed Skills, and evidence-led changes within granted authority. Keep the entry, workflow, and template consistent with that model.

Edit the canonical `docs/user/` and `docs/design/` sources. The build carries both complete trees into the Skill under `docs/`, preserving their structure and relative links. Bundle links to Doctidex guidance must resolve within the installed Skill. Keep repository-only links, source mappings, and development procedures in `docs/dev/`. Follow [package acceptance](../../../docs/dev/testing.md#package-acceptance) after changing shipped guidance or moving a bundled page.

## Writing and review

Choose tutorial, workflow guide, or reference deliberately. A tutorial leads through a goal with prerequisites and verification. A workflow guide explains the choice and consequences of related operations. A command reference gives the synopsis, defaults, allowed combinations, observable effects, output, and failure behavior that a reader needs for exact lookup. Check examples against the supported interface and use links to point to related detail.

When a design or implementation changes a domain model, update the affected terms, diagrams, examples, and code mappings together. Use the same terms in issue records, design docs, user docs, code, and tests.

Before handoff, verify that:

- each document is under the correct `docs/` subtree;
- the root README agrees with the current package and canonical guides, and its links work from GitHub and the npm package page;
- user docs explain usage without requiring design-document context;
- design docs state current constraints, and implementation mappings remain discoverable from the development docs;
- temporary issue/document drift is resolved after implemented confirmation;
- links and heading anchors resolve in the repository and the installed bundle;
- the packaged user and design trees match their canonical sources, and guidance works without a source checkout;
- each detailed explanation has a clear owner and uses the established domain terms.
