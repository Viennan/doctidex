---
name: doctidex-scaffolding-builder
description: Maintain the repository's AGENTS.md hierarchy and doctidex-prefixed Skills as a coherent, discoverable agent guidance system. Use before changing any in-scope scaffolding.
---

# Doctidex Scaffolding Builder

This is a guide, not a script. Use judgment to keep the repository's agent scaffolding coherent, discoverable, and proportionate to the work it supports.

## Scope

This Skill governs every repository `AGENTS.md` and every repository Skill whose directory name begins with `doctidex-`, wherever they are located. It covers creation, revision, refactoring, relocation, and removal, including this Skill itself. It also governs the links, hierarchy descriptions, and routing guidance that keep those artifacts usable.

Before changing an in-scope artifact, read the applicable `AGENTS.md` files and the relevant Skills. Treat historical material under `v2-reference/` as reference material unless the requested work explicitly changes it.

## Hierarchy and placement

The root `AGENTS.md` owns repository-wide identity, stable authority locations, and workflow routing. A nested `AGENTS.md` supplements the root and every applicable parent within its directory scope. It does not replace or silently override them. Read every `AGENTS.md` on the path to the files being changed.

Prefer a flat hierarchy of three levels or fewer, counting the root as level one, and keep the number of `AGENTS.md` files low. Treat both as preferences rather than limits. Add a nested file only when its scope-specific instructions materially improve organization, local guidance, or on-demand context loading. Deeper levels are appropriate when they keep growing guidance clear and usable, including when an ancestor would otherwise approach its practical instruction-size limit. Do not create a nested file solely to repeat parent guidance or satisfy a numeric target.

Keep local and durable rules in the nearest useful scope. Keep the root guide concise and link to deeper guidance instead of accumulating local detail there. Keep any directory diagram and explicit scoped-file inventory synchronized with the actual tree. A diagram may summarize the repository layout rather than enumerate every directory. Do not expand `.agents/skills/` or list individual Skills in a root directory diagram; link to Skills from the workflow guidance where agents need them. Show scoped `AGENTS.md` locations so their applicability is discoverable.

Use `AGENTS.md` for stable policies, local constraints, and workflow selection. Extract reusable workflows and recurring operational guidance into Skills. When multiple `AGENTS.md` files repeat substantially similar instructions, consolidate the shared procedure into one Skill and leave scope-specific routing in each relevant guide.

## Skill design

Repository Skills use a `doctidex-` directory name and contain a `SKILL.md` with concise, discriminating frontmatter. Begin each Skill with a clear statement that it is a guide, not a script. State its scope, meaningful constraints, decision points, and review checks without duplicating general repository facts that are already authoritative elsewhere.

Keep Skill descriptions short enough to distinguish when the Skill applies. Put workflow steps and domain rules in the Skill body. Do not add a standalone related-Skills inventory. Link to another Skill where a concrete step or check requires it.

For the user-installable Doctidex Skill under `src/bundled-skill/`, use the [bundled Skill guidance](../doctidex-doc-maintenance/SKILL.md#bundled-skill). The product bundle targets other workspaces and carries its own explanations and references. This repository's local builder governs the repository's own scaffolding.

## Skill trigger guidance

An `AGENTS.md` trigger must contribute information that is difficult to infer from the Skill description. Add scope-local selection context such as the affected artifact, a non-obvious trigger signal, a required sequence, or a repository-specific constraint. Do not paraphrase the description as the trigger.

Use prompts that help an agent decide when a Skill applies and how it fits with local work. Avoid repeating a Skill's workflow in `AGENTS.md`.

## Terminology and language

Write all managed scaffolding in English. Use established, consistent terms when they reduce repeated explanations. Link a term to its defining source when readers may lack the surrounding context. Prefer concise terms and precise links over inventing shorthand.

## Evidence-led maintenance

Refactor managed scaffolding when a guide approaches a relevant instruction-size limit, when several guides repeat substantial workflow text, when a tool or supported workflow changes, or when concrete use shows that existing guidance is stale or misleading. These are opportunities for judgment, not a checklist that requires every possible refactor.

Strong evidence for a guidance defect includes a user correction or a tool result that differs from the expectation used to choose or operate it. When such evidence appears, inspect the relevant workflow and its related guidance, identify the source of the misunderstanding, and improve the smallest authoritative set of artifacts. This may mean clarifying a scope-specific trigger, improving a Skill description or body, removing obsolete tool instructions, or documenting a reliable way to use an external tool.

Make in-scope improvements autonomously when the evidence identifies a clear, bounded correction. Preserve unrelated guidance and avoid speculative rewrites. If the evidence exposes an unresolved product or policy decision, record the uncertainty for the user instead of presenting an assumption as settled policy.

## Review

Before handoff, verify that:

- each changed artifact is discoverable from the applicable guidance;
- every nested `AGENTS.md` supplements its parent without contradiction;
- Skill names, frontmatter, links, and trigger conditions are accurate;
- scope-specific triggers add context beyond Skill descriptions;
- repeated workflow guidance has a clear owner;
- directory diagrams and scoped-file inventories match the tree;
- changed prose is concise, specific, and in English.
