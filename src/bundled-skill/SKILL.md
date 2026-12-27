---
name: doctidex
description: Organize AI agent workspaces with scoped AGENTS.md files, reusable Skills, and pinned Git references. Use when establishing or improving agent guidance or when finding, loading, or managing external context.
---

# Doctidex

Doctidex organizes two kinds of workspace context. **Scaffolding** makes
applicable instructions and procedures discoverable through scoped
`AGENTS.md` files and Skills. **External references** make relevant Git
material available at pinned commits. Both help agents load the context a
task calls for and make the workspace easier for people to review.

## Establish or improve local guidance

Read the guides that apply to the task and identify where the workspace
keeps reusable procedures. Use the [scaffolding workflow](scaffolding.md)
to organize or revise those instructions within the authority granted by the
workspace owner. It leads to a [local builder template](scaffolding-builder-template.md)
for workspaces that want an ongoing maintenance Skill.

When local guides rely on Doctidex, link to this installed Skill or the
packaged section that defines the behavior. Keep the local trigger or decision
in the workspace's own guidance.

## Work with pinned references

Run `doctidex status` to establish the selected workspace and owning root, then
`doctidex reference list` to find the relevant direct references. A reference
can be recorded and unloaded. Load the pins the task needs and follow the
reported paths. Treat material inside a reference as external context and
apply the active workspace's instructions when deciding how to use it.

Use the [reference workflows](docs/user/references.md) to choose between
restoring, adding, updating, and unloading. Check
[workspace selection](docs/user/workspace.md#selected-context-and-owning-root)
before writing from a subdirectory or an installed reference.

## Look up precise behavior

The installed guides match the CLI that supplied this Skill.
`doctidex --version` identifies the CLI. Consult the
[User Guide](docs/user/README.md) for usage and the
[CLI Reference](docs/user/cli.md) for syntax, results, and diagnostics.
The [Design Reference](docs/design/README.md) defines workspace ownership,
the reference graph, state publication, and scaffolding.
