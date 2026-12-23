---
name: doctidex-doc-maintenance
description: Organize and maintain Doctidex user and design documentation under docs/ so current behavior, design constraints, and usage guidance remain clear and synchronized.
---

# Doctidex Documentation Maintenance

This is a guide, not a script. Use it when creating, changing, reviewing, or synchronizing documentation under the repository `docs/` directory.

## Organization

Keep user documentation under `docs/user/`. It covers prerequisites, installation, invocation, parameters, expected behavior, error handling, and best-practice cookbooks. Make it sufficient for a user to follow the product's intended design. State usage-required context in place and remove wording that could create a predictable misunderstanding.

Keep design documentation under `docs/design/`. It describes the current architecture, domain model, design constraints, and solution patterns at a level above individual implementation details. Use [doctidex-domain-language](../doctidex-domain-language/SKILL.md) for terms and model definitions. Link design concepts to representative code locations when that mapping helps readers verify the implementation. Do not turn design documents into file-by-file implementation tours.

Use `docs/dev/` for development-facing guidance such as testing and contributor workflows. Keep each document's scope narrow and place it under the directory that owns that subject.

When establishing a document structure, reference pattern, or cookbook convention, inspect mature documentation from comparable repository and command-line tools. Adopt familiar patterns when they fit Doctidex's user surface, and explain product-specific constraints where a direct copy would mislead.

## Authority and synchronization

Issue documents retain the rationale and trajectory of a decision. Non-issue documents state the current user surface and design. Avoid copying issue history into user or design docs.

During `proposed` and `processing`, affected documents may temporarily lag the issue while the design and implementation are being worked out. After the user approves the verified result for `implemented` status, synchronize all affected user, design, and development documents before the issue directory moves to `implemented`. Complete this in the same change or a coordinated follow-up. The synchronization must reflect shipped behavior and the final domain language.

## Writing and review

Choose tutorial or reference form deliberately. Tutorials lead a reader through a goal with ordered prerequisites and verification. References define a lookup surface completely. Keep examples and links anchored to the current design. Use relative links for repository documents and repair links when files move.

When a design or implementation changes a domain model, update the affected terms, diagrams, examples, and code mappings together. Use the same terms in issue records, design docs, user docs, code, and tests.

Before handoff, verify that:

- each document is under the correct `docs/` subtree;
- user docs explain usage without requiring design-document context;
- design docs state current constraints and link to representative implementation anchors;
- temporary issue/document drift is resolved after implemented confirmation;
- links resolve and describe current behavior;
- prose does not duplicate issue rationale or invent competing domain terms.
