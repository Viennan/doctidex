---
name: doctidex-domain-language
description: Establish and maintain Doctidex's shared Domain-Driven Design language across issues, design documents, user documentation, TypeScript code, and tests.
---

# Doctidex Domain Language

This is a guide, not a script. Use it whenever a feature or design introduces, renames, removes, or changes the meaning of a domain concept.

## Ubiquitous language

Treat the domain language as shared across users, issue records, design documents, code, and tests. Prefer one established term for one concept. Do not let a local implementation abbreviation, framework term, or temporary issue phrase become a competing name.

Define authoritative terms in the relevant design documentation under `docs/design/`, then use the same spelling and meaning in the issue's design and implementation records. Link to the defining design term when the surrounding context is not enough.

## Model definition

For every new or changed domain model, state its identity, lifecycle, ownership, relationships, invariants, and observable responsibilities. Distinguish domain semantics from storage, transport, UI, and implementation representations. Name boundaries and state transitions explicitly. Resolve synonyms and overloaded terms before implementation begins.

## Change propagation

When the domain language changes, search and update all affected issue documents, design documents, user-facing explanations, TypeScript types and APIs, test names, and test-purpose comments. A passing test does not justify leaving two terms for the same concept.

Review proposed terms for clarity, discoverability, and consistency with the current design. Record unresolved naming decisions in the issue design instead of silently introducing a local synonym.

## Review

Before handoff, verify that:

- each domain concept has one clear term and definition;
- model changes specify identity, lifecycle, relationships, ownership, and invariants;
- issue, documentation, code, and tests use the same language;
- implementation representations are not presented as domain semantics;
- affected references and test-purpose comments were updated.
