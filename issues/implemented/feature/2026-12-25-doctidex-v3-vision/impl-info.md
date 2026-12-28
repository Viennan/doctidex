# Implementation Record

The user approved the verified v3 implementation for closure on 2026-12-26.
The completed documentation reflects the delivered CLI and bundled Skill.

## Delivered

- TypeScript CLI for workspace discovery, scoped initialization, reference
  management, on-demand restore, and orphan cleanup.
- Versioned portable manifests, root-owned share worktrees, context-specific
  links, and a shared bare repository cache.
- Per-user workspace and cache coordination using the session runtime directory,
  with resumable publication of workspace changes.
- One English Skill bundled with the CLI and installable via `doctidex install`.
  The entry and scaffolding workflow link to complete packaged copies of the
  User Guide and Design Reference. The design docs define hierarchical
  `AGENTS.md`, content organization, bounded adaptation, and managed Skill
  names. The bundle includes a local scaffolding-builder template.
- User, design, and development documentation and reusable TypeScript test
  fixtures. Tests use the root development dependencies and isolate caches,
  Git state, workspaces, and installation targets under `.tmp/`.

## Implementation notes

Restore walks committed declarations keyed by repository identity and full
commit. The local index tracks published bindings separately. This allows
disconnected cycles to be collected without opening manifests for unloaded
references and keeps a shared installation live when one binding is removed.

The publication record separates preparation from publication. A failure before
publication can abandon worktrees prepared by that operation. A writer can
resume publication already in progress when affected paths still match the
record. CLI readers report recovery needed in that state. Coordination covers
processes in the same user runtime directory. Local worktree ownership uses Git
registration and the pinned commit. [Publication code](../../../../src/transaction.ts)

The npm package contains ordinary ESM generated from erasable TypeScript and a
single bundled Skill. The build uses Node.js 24's TypeScript stripping. The
package was exercised locally on macOS. [Development and acceptance](../../../../docs/dev/README.md)

The repository's documentation maintenance Skill records the authoring and
packaging rules established during review. The scoped guides route edits to
the installed Skill and its canonical documents through the same checks.
[Documentation maintenance](../../../../.agents/skills/doctidex-doc-maintenance/SKILL.md)

## Verification

- `npm run typecheck` passes.
- `npm test` passes all 15 tests, covering pinned restore, selective and recursive loading, workspace
  discovery, path collisions, cleanup, recovery, and concurrent access.
- `npm run test:alpha` builds, packs, installs, and runs the CLI against local
  fixtures, including a clean workspace and an isolated cold cache. It also
  verifies that installed Skill links resolve within the bundle, both
  documentation trees match their repository sources, the builder template is
  discoverable, and reinstall preserves local edits.
