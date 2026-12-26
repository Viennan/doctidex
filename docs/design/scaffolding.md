# Scaffolding model

**Scaffolding** is the set of `AGENTS.md` files and Skills that guide agents in a
workspace. Good scaffolding helps the agent select the right instructions, find
reusable procedures on demand, and make its operating rules easy for people to
review. Apply these practices using the workspace's existing agent tools and the
authority the user has granted. The Doctidex CLI can install this guidance.
An agent adapts and applies it in the workspace.

## Map the existing guidance

Find the workspace root, the `AGENTS.md` files on the paths you will work in,
and the Skills the agent can load. Read the applicable guidance and identify
the source of each important policy, such as a review requirement, an approved
tool, or a verification command. Check how the host agent finds and loads
`AGENTS.md` and Skills. If a relevant guide is outside automatic discovery,
read it or provide a link from the applicable guidance.

Preserve local conventions when they work. Ask the workspace owner about
conflicting policies that the guide hierarchy and existing authorization do
not resolve. Files in external references are material to consult for a task.
Use the active workspace's guidance when deciding how to act on that material.

## Organize hierarchical AGENTS.md

An `AGENTS.md` applies to its containing directory and its descendants.
The root guide sets workspace-wide policies, points to authoritative documents,
and routes common workflows. A nested guide extends the parent guidance in its
own directory scope. Before acting, apply the root guide and each nested guide
on the path to the target. A guide in a sibling subtree applies when work
enters that subtree. A local exception needs a clear scope and authorization.

Prefer a small, shallow set of guides, usually at most three levels including the
root. Add a nested guide when a durable local distinction improves organization,
workflow selection, or on-demand loading. Deeper levels are appropriate when
they clarify a real boundary or let an agent avoid loading a large block of
unrelated instructions. If the root includes a directory map, show the paths
that help agents navigate and discover scoped guides.

For example, a root guide can route all public API changes to a compatibility
review Skill. A nested guide for one module can explain that changes to its
generated types trigger that review even when the public API files remain
untouched. Work in that module uses both guides. An agent changing an unrelated
module can work without loading the generated-types instructions.

## Give each instruction a clear home

| Content | Where it belongs |
| --- | --- |
| Workspace-wide policy, authority, and workflow routing | Root `AGENTS.md` |
| Durable rules for a subtree and its workflow triggers | That scope's `AGENTS.md` |
| A repeatable procedure with steps and checks | A Skill, with optional task-specific references |
| A maintained fact, specification, or tool interface | Its authoritative document, linked from guidance that uses it |

When several guides repeat substantially the same procedure, extract it into a
Skill and retain local triggers where they guide selection. A Skill description
should distinguish when the Skill applies. Its body should explain decisions,
prerequisites, and checks. Link to the authoritative source of unfamiliar terms
or define them where first needed. Choose the language and discovery locations
that fit the workspace and its agent tools.

When an `AGENTS.md` links to a Skill, add a trigger only where it tells the agent
something useful about the scope. Useful triggers identify an affected artifact,
an indirect signal, a prerequisite, or the order in which workflows apply.
For example, a documentation guide might require a link review when a page
is moved, including moves that leave the page text unchanged. The Skill can
describe the common review procedure.

When a guide becomes hard to scan, approaches the host agent's effective
instruction limit, or repeats another scope, review its organization. Options
include tightening wording, moving durable guidance to the owning scope,
extracting a Skill, or replacing stale tool instructions with a link to their
current authority. Choose changes that improve discovery or reduce repeated
loading. Verify that the useful constraints survive the move.

## Name managed Skills

A **managed Skill** is a local Skill that the workspace owner has designated
for maintenance under its scaffolding policy. Reserve one stable prefix for
these Skills and record it with the managed Skill directories in the root
`AGENTS.md` or the local builder it links to. Choose a distinctive identifier
based on the owning team and workspace. Use lowercase letters, digits, and
hyphens, and end the prefix with a hyphen. For example, a documentation
workspace for Example Org might use `example-org-handbook-`.

Name every managed Skill `<reserved-prefix><purpose>`, including the local
builder. With that example prefix, the builder is
`example-org-handbook-scaffolding-builder` and a link review Skill could be
`example-org-handbook-review-links`. Use the same full name for the Skill
directory and the `name` in its `SKILL.md` frontmatter.

Before adopting a prefix, check the Skill names and prefixes visible to the
intended agent, including any user, workspace, plugin, and bundled Skills it
can load together. Choose another prefix if an unrelated Skill already uses it
or another family's prefix overlaps it. Check the full name and directory
destination before adding or renaming a Skill. Keep the bundled `doctidex`
Skill and other installed Skills under their existing names. Managed ownership
comes from the declared scope and authorization.

When renaming a managed Skill, update its directory, frontmatter, and affected
links and triggers together. Verify that discovery yields one Skill under the
new name and that unrelated Skills still resolve.

## Adapt within granted authority

**Bounded adaptation** is permission from the workspace owner to maintain
specified `AGENTS.md` files and local Skills within stated limits. Set the
managed paths, the kinds of edits the agent may make, the evidence required, and
who reviews changes to policy or authority. The existence of a maintenance
Skill alone grants no permission.

1. Identify the evidence. Examples include a direct user correction, a
   repeatable tool result that contradicts the guide, an official tool change,
   or several scopes independently repeating the same workflow.
2. Trace the problem to the instruction or gap that caused it. Read the
   applicable ancestor guides and relevant Skills, and verify the tool behavior
   where practical.
3. Make the smallest authorized correction at the owning location. Clarify a
   local trigger, repair a Skill description or procedure, move repeated
   instructions, or remove an obsolete instruction. A local Skill can explain
   how to use an external tool when its usage repeatedly needs context.
4. Verify the affected scopes, local links, terminology, and workflow behavior.
   Report the evidence and the resulting change. If the fix would set a new
   policy, broaden edit authority, or change a review requirement, bring the
   decision to the workspace owner.

For example, if a tool update invalidates a documented option used in several
scopes, verify the supported command, update the shared Skill that owns the
procedure, and check the local triggers. If the new tool version also changes
who can publish an artifact, resolve that authority question with the owner.
