---
name: example-org-handbook-scaffolding-builder
description: Maintain this workspace's AGENTS.md hierarchy and local Skills when their scope, organization, routing, or instructions need revision.
---

# Workspace Scaffolding Builder

Use this Skill to maintain the instructions agents rely on in this workspace.
When adopting this template, reserve a workspace-specific prefix and replace
`example-org-handbook-` in the frontmatter name and managed scope below.
Save the file as `SKILL.md` in a directory with the same full name. Adapt the
managed paths, authorization boundary, and verification steps to the workspace.
Link it from the root `AGENTS.md` where agents need it.

## Scope and authorization

Identify the root `AGENTS.md`, the nested guides, and the local Skill
directories this workflow can maintain. Read the applicable ancestor guides
and relevant Skills before proposing an edit. Follow the user's instructions
and the workspace's recorded authorization. If the owner has granted bounded
maintenance permission, use it only for the designated paths and changes.
Seek the owner's decision when a change introduces policy, expands authority,
or modifies required review.

## Managed Skill names

Managed Skills in the declared directories use the reserved prefix
`example-org-handbook-`. This includes the builder itself. Match the full
directory name to the `name` in `SKILL.md`. Verify that other Skills visible to
the agent use distinct names and that unrelated Skill families use separate
prefixes. Preserve externally supplied Skill names. Update the directory,
frontmatter, links, and triggers together during an authorized rename.

## Place and route instructions

- Keep shared policy and authority locations in the root `AGENTS.md`. Apply the
  root guide and each nested guide on the path to the work.
- Add a nested guide for a durable scope distinction that helps the agent
  choose or load instructions. Keep the hierarchy shallow, usually three
  levels or fewer including the root. Use deeper scopes when they improve
  clarity or avoid loading irrelevant instructions.
- Extract repeated procedures into reusable Skills. Give each Skill a clear
  description, explain its steps and checks in its body, and link to deeper
  details from the step that needs them.
- Use scoped Skill triggers to express local facts such as an affected
  artifact, an indirect signal, or a prerequisite. Keep detailed procedures in
  the Skill. Resolve or link to unfamiliar terms where they are introduced.
- When guides become long, repetitive, or stale, tighten the wording, move
  material to the scope that owns it, or extract shared procedures. Preserve
  applicable constraints and routing as you reorganize.

## Improve from evidence

1. Record the observation that warrants the change, such as a user correction,
   a reproducible tool mismatch, or substantial duplicated guidance.
2. Find the instruction that caused the problem or identify the missing rule.
   Check the tool's current behavior and the instructions that apply around it.
3. Revise the smallest authorized set of files. Preserve existing policy and
   local edits. Bring unresolved decisions about policy or authority to the
   workspace owner.
4. Verify that affected links resolve, scoped guides agree with their
   ancestors, and a representative task discovers the intended Skill. Report
   what prompted the change and where the updated guidance lives.
