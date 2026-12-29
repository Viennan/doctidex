# Bundled Skill versioning and agent-led upgrade

## Design summary

The bundled Doctidex Skill is a compatibility companion for the CLI that
supplied it. Its frontmatter records the exact CLI version it supports. Each
owning workspace records the relative path of its canonical Skill installation
in `.doctidex/status.json`.

When the CLI finds a missing or incompatible Skill, it protects ordinary
workspace mutations. `status`, `reference list`, `install`, `--help`, and
`--version` remain available so an agent can inspect the problem and perform an
upgrade. If an existing Skill directory is recognizable as a Doctidex bundle,
`install` places the current bundle in a version-named staging directory below
that canonical directory. The agent reads the staged guidance, updates the
workspace scaffolding and canonical Skill, verifies the version, and removes
the staging directory. The CLI does not overwrite the canonical Skill or edit
workspace scaffolding during this migration.

The manifest remains `formatVersion: 1`. Skill metadata is an additive optional
field so existing reference records remain readable. An older CLI can ignore
this field, which is a known compatibility consequence of retaining the format
version.

## Domain language

### Bundled Skill

The user-installable Skill shipped by a Doctidex CLI. Its canonical directory
has the basename `doctidex` and its entry file is `SKILL.md` with frontmatter
`name: doctidex`.

### Skill version

The SemVer value in the bundled Skill frontmatter under `version`. It expresses
the CLI version with which the Skill is intended to work. The value is a
compatibility declaration, not a content fingerprint.

### Canonical Skill installation

The single Skill directory recorded by the owning workspace manifest. This is
the path agents should use for Doctidex guidance and the path whose version the
CLI checks.

### Skill staging directory

A temporary version-named child directory created below a recognized canonical
Skill during an upgrade. It contains the new bundle for agent review and
migration. It is not the canonical installation and must be removed after the
canonical installation has been updated.

### Skill compatibility

The relationship between the canonical Skill version and the running CLI
version. Compatibility is `matched` only when both are valid and exactly equal.
An absent version is `legacy` and is treated as older than the running CLI. A
different valid version is `mismatched`. A missing or malformed installation is
`missing` or `unrecognized`.

### Assistive command

A command that can inspect the workspace or prepare the Skill upgrade without
changing reference bindings. The initial assistive set is `status`,
`reference list`, `install`, `--help`, and `--version`.

## Manifest extension

The manifest keeps its existing format version and reference representation.
It gains an optional `skill` object for the canonical installation path.

```json
{
  "formatVersion": 1,
  "skill": {
    "path": ".agents/skills/doctidex"
  },
  "references": []
}
```

The path is relative to the owning workspace root and uses `/` separators in
the portable manifest. It must be non-empty, relative, normalized, and free of
`.` or `..` path components. It cannot resolve outside the workspace. The
manifest stores the canonical directory, not the `SKILL.md` file and not a
staging directory.

The `skill` field is optional when reading existing `formatVersion: 1`
manifests. A manifest without it is an `unregistered` Skill state. The next
successful `install` records the selected canonical path while preserving all
reference entries. The CLI does not infer a custom Skill path from arbitrary
directories.

The active Skill record belongs to the owning root selected for the command.
When a command starts inside a referenced worktree, preflight checks the
owning root's canonical Skill. A manifest committed inside the referenced
repository remains external context for the current operation. Its optional
Skill record is not inspected for compatibility and does not replace the
active Skill of the owning root.

The owning root's Skill governs Doctidex CLI operations and Skill compatibility
checks only. When reading or evaluating material from the referenced worktree,
the agent must also read and follow that worktree's applicable `AGENTS.md`
files and Skills. Using the owning root's Doctidex Skill does not suppress the
referenced worktree's own content guidance.

This boundary is intentional. A reference worktree can be built with a
different Doctidex CLI and Skill version while remaining useful as pinned
reference material. The current compatibility contract covers the CLI and
Skill that operate the owning workspace. Compatibility checks for a referenced
manifest may be added later if changes to `status.json` or the `.doctidex/share`
layout make the reference structure itself unusable.

## Bundle metadata and release alignment

Every installed bundled Skill contains frontmatter equivalent to:

```yaml
name: doctidex
version: 3.0.0
description: Organize AI agent workspaces with scoped AGENTS.md files, reusable Skills, and pinned Git references. Use when establishing or improving agent guidance or when finding, loading, or managing external context.
```

The value is derived from the package version that supplies the CLI. The build
materializes it into the distributed bundle, and the source-run CLI uses the
same package version when it installs from the source tree. Release checks
verify that the bundled value and `doctidex --version` agree with the package
version.

The version check does not replace file-content handling. A same-version Skill
may contain intentional local edits and remains compatible. Installation does
not overwrite such a directory merely because its bytes differ from the
shipped bundle.

## Compatibility preflight

Before a workspace-mutating command runs, the CLI resolves the owning root,
loads that root's manifest, and inspects its recorded canonical Skill. The inspection
returns a compatibility record with the expected CLI version, recorded path,
observed Skill version when available, and one of these states:

| State | Meaning |
| --- | --- |
| `matched` | The canonical Skill is recognized and its version exactly equals the CLI version. |
| `unregistered` | The manifest has no canonical Skill path. |
| `legacy` | The canonical Skill is recognized but has no `version` field. |
| `mismatched` | The canonical Skill has a valid version different from the CLI version. |
| `missing` | The manifest path or its `SKILL.md` entry is absent. |
| `unrecognized` | The path exists but does not identify a bundled Doctidex Skill. |
| `matched-with-staging` | The canonical Skill is compatible, but a leftover staging directory is present and should be removed. |

`status` always reports this record. It remains usable when the state is not
`matched`, so an agent can inspect the expected version, active path, and any
staging path. `matched-with-staging` is a cleanup warning. The canonical Skill
is already compatible, so ordinary commands remain available while `status`
directs the agent to remove the stale staging directory.

The following commands remain usable in every compatibility state:

- `doctidex --help`
- `doctidex --version`
- `doctidex status`
- `doctidex reference list`
- `doctidex install`

The status result includes a record shaped like this when the owning root has a
registered Skill path:

```json
"skill": {
  "path": ".agents/skills/doctidex",
  "version": "3.0.0",
  "expectedVersion": "3.0.0",
  "compatibility": "matched"
}
```

Mismatch results add `stagingPath` when a prepared bundle exists. An
unregistered or missing installation omits `version` and reports the observed
compatibility state.

`reference add`, `reference update`, `reference remove`, and `restore` require
`matched`. A blocked command exits with status 1 and reports a diagnostic that
includes the canonical path, observed state, expected CLI version, and the
install command needed to prepare the upgrade. It does not change workspace
metadata or reference bindings.

An absent `skill` field is therefore actionable legacy state. A workspace that
has no Skill record can inspect its state and run `install`, while ordinary
reference mutations wait until the installation path has been registered and
the Skill version matches.

## Installation and initialization

`install` resolves its destination from the invocation directory in the same
way as today. The target Skill directory is the `doctidex` child of that
destination. The target must be inside the selected owning workspace because
the manifest stores a workspace-relative path. An outside target is rejected
before any filesystem mutation.

When no managed workspace exists, `install` may initialize one if the selected
directory is an eligible workspace root under the existing discovery rules. It
creates an empty `formatVersion: 1` manifest with the `skill.path` record. In a
Git workspace it also applies the existing generated-path ignore rules through
the same publication boundary used by reference writes. An invalid or occupied
`.doctidex` directory is preserved and blocks initialization.

When a managed manifest already records a canonical path, an installation at a
different path is rejected. This prevents one workspace from silently adopting
two competing canonical Skills. Moving the installation is a separate future
operation.

The install cases are:

1. **No target directory**. Materialize the current bundle atomically, record
   the canonical path, and return a `matched` result.
2. **Recognized target with the current version**. Preserve the directory and
   local edits, record the path if it was not yet registered, and return a
   `matched` result.
3. **Recognized target with a missing or different version**. Create or reuse
   `<canonical-path>/<current-cli-version>/` as a staging directory. Return a
   successful `upgrade-required` result containing the canonical and staging
   paths, the observed version state, and the migration instruction.
4. **Existing target with an unrecognized identity**. Preserve it and report an
   occupied destination. Do not treat an arbitrary `doctidex` directory as a
   bundle.

The staging directory is created only when it is absent or already contains
the exact current bundle. A conflicting existing staging path is preserved and
reported as occupied. Repeating `install` after a successful staging operation
is idempotent and returns the same upgrade information.

The canonical directory is recognized using its basename, a readable
`SKILL.md`, and frontmatter with `name: doctidex`. A missing `version` is valid
legacy metadata. A malformed version or malformed frontmatter produces an
unrecognized installation and does not trigger an overwrite.

## Agent-led upgrade workflow

The new bundled Skill must explain this workflow in its entry document and in
the scaffolding guidance it links:

1. Read the staged `SKILL.md` and the bundled documentation at the reported
   staging path.
2. Read the applicable workspace `AGENTS.md` files and managed local Skills.
3. Identify links, triggers, or local procedures that refer to the old bundle
   or depend on its wording.
4. Update the workspace scaffolding and canonical
   `.agents/skills/doctidex/` contents using the new guidance. Preserve local
   edits when they remain intentional and compatible. The agent owns this
   judgment because the CLI cannot distinguish local policy from obsolete
   copied text.
5. Verify that the canonical `SKILL.md` has `name: doctidex` and
   `version: <current-cli-version>`.
6. Remove the staging directory.
7. Run `doctidex status` and confirm `skill.compatibility` is `matched` before
   resuming ordinary commands.

The CLI never activates the staging directory, merges local files, edits
`AGENTS.md`, or removes the staging directory automatically. If migration is
interrupted, the old canonical Skill remains in place and the staging bundle
can be inspected or recreated.

## Sibling Skill rule

The manifest identifies one canonical Doctidex Skill path. The CLI accepts one
registered path and rejects a second installation path for the same workspace.
The staging child is a migration artifact and is never recorded as canonical.

The bundled guidance tells agents to use only the recorded canonical path for
Doctidex CLI and Skill-compatibility instructions. It also tells them to read
the referenced worktree's own applicable guidance when assessing content from
that worktree, and to remove the staging directory after migration. Doctidex
can enforce this rule for its own registered bundle. It cannot control
unrelated user, plugin, or global Skills that a host agent may discover outside
the workspace. Those copies remain outside this issue's programmatic
guarantee.

## Failure and recovery semantics

- Skill recognition, manifest validation, and path containment checks happen
  before mutation.
- A failed fresh installation removes only its own newly created staging files
  and leaves an existing workspace untouched.
- A failed manifest publication leaves the previous manifest and canonical Skill
  intact. The existing operation recovery mechanism reconciles any prepared
  metadata write.
- A failed upgrade staging operation leaves the old canonical Skill intact and
  preserves a conflicting staging directory for inspection.
- A blocked ordinary command does not fetch Git data, change bindings, or
  modify the manifest.
- A stale staging directory after the canonical Skill has been upgraded is
  reported by `status` as cleanup-needed. It does not become active.

## Affected surfaces

### TypeScript behavior

- Manifest validation and serialization gain the optional Skill installation
  record while retaining `formatVersion: 1`.
- Skill frontmatter parsing provides recognition and exact version comparison.
- CLI dispatch performs compatibility preflight and applies the assistive
  command allowlist.
- Skill installation handles initialization, canonical-path conflicts,
  version staging, idempotent retries, and structured diagnostics.
- Bundle construction materializes the package version in `SKILL.md` for both
  packaged and source-run CLI paths.

### Tests

End-to-end tests should cover fresh initialization, legacy unversioned bundles,
same-version local edits, version mismatch staging, staging conflicts, path
containment, canonical path conflicts, command blocking, assistive command
availability, interrupted migration, removal of the staging directory, and a
command from a referenced worktree whose committed Skill metadata uses a
different version. The last case must continue using the owning root's active
Skill check without blocking on the referenced metadata, while documentation
still directs the agent to read the referenced worktree's own applicable
guidance. Package acceptance should verify the frontmatter version, the
migration guidance, and the installed bundle's self-contained links.

### Documentation

The user CLI reference should define the manifest Skill record, the install
results, the assistive command behavior, and mismatch diagnostics. The
workspace model should define the canonical Skill path and its portability.
The bundled `SKILL.md` and scaffolding workflow should explain the agent-led
upgrade sequence and the single-effective-Skill rule. The design reference
should own the terms and invariants used by these documents.

## Implementation authorization

The user reviewed this design and authorized implementation. The resulting
implementation record is [impl-info.md](impl-info.md).
