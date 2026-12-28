# Generalize the bundled scaffolding-builder guidance

## Request

Use this repository's scaffolding builder as the basis of the bundled
template. Carry forward practices such as scope-specific Skill triggers and
consistent terminology. Generalize the wording and remove this repository's
development procedures. Give the design documentation a systematic account of
the architecture and authoritative definitions of its terms. Encourage agents
creating local scaffolding to link to the installed Doctidex Skill for both
scaffolding and other relevant product guidance so local instructions retain
the same meaning.

## Scope and impact

This issue follows the [v3 workspace tooling implementation](../../../implemented/feature/2026-12-25-doctidex-v3-vision/design.md#bundled-skill-and-documentation).
It updates the scaffolding design reference, bundled entry point, workflow,
and template. The existing build already packages the design reference, so
the work fits the current CLI and packaging interface. Keep the template
independent of repository-specific names, links, language requirements, and
maintenance procedures.

## Direction

The user requested the documentation changes and specified the internal builder
as the starting point. Use it as an editorial source, with the design reference
owning shared explanations. Resolve links to the consumer's actual installed
bundle when adapting the template so a local copy works with the workspace's
Skill discovery and installation paths.

## Acceptance

- The template retains transferable practices from the internal builder and
  works after adaptation in a consumer workspace.
- The design reference defines the architecture and domain terminology,
  including Skill triggers and the ownership of definitions.
- The bundled entry and workflow explain how to link local scaffolding to
  the right installed Doctidex guidance, including CLI and reference topics.
- The installed bundle remains self-contained.
