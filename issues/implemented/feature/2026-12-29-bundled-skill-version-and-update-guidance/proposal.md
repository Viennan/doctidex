# Version and update guidance for the bundled Skill

## Original request

Improve the bundled Skill update mechanism by strengthening the guidance shown
to agents so they handle updates deliberately. The proposal should address
these requirements:

- Sibling Skills must not be treated as simultaneously effective when they
  represent competing versions of the bundled Doctidex guidance.
- The bundled Skill must record the CLI version that supplied it in its
  frontmatter. The value must be available for programmatic compatibility
  checks.
- A bundled Skill with no recorded version must be treated as older than the
  current CLI version.
- The proposal must define how an already-installed bundled Skill is updated.
  The user will provide more detailed direction for this part during the
  proposal discussion.

The phrase “fontformatter” is interpreted as the Skill frontmatter metadata.

## Current problem

The package has a single version in `package.json`, and `doctidex --version`
reads that value. The bundled Skill has no version field. Installation copies
the current bundle into the fixed `doctidex/` directory and accepts an existing
copy only when all bundled files are byte-for-byte identical. A changed copy is
reported as occupied, so the CLI has no compatibility comparison or update
workflow. The current Skill says that its guides match the CLI that supplied it
but does not explain how an agent should identify, replace, or reconcile an
older installation.

The current documentation also says that sibling Skills remain available. That
statement does not establish how an agent should resolve two sibling bundled
Skill copies or other Skills that claim overlapping Doctidex guidance. The
effective-discovery behavior belongs partly to the host agent, so the product
needs a clear Doctidex-side rule and an agent-facing prompt that avoids treating
competing copies as co-effective.

## Feasibility and impact

The change affects the bundled Skill frontmatter and entry guidance, the
`install` command and its file comparison behavior, CLI version exposure,
package and Skill acceptance tests, and user documentation. It may also affect
the local scaffolding guidance when the installed Skill is linked from
`AGENTS.md` or a workspace-local builder Skill.

The package already has one authoritative CLI version and builds the Skill from
the same source tree, so recording that version in generated bundle metadata is
compatible with the existing release model. A missing field can be handled as
legacy metadata during compatibility checks without changing existing files in
consumer workspaces. The manifest remains at `formatVersion: 1`, with the Skill
installation metadata represented as an additive field that older parsers may
ignore. This preserves the current manifest format contract while leaving an
older CLI unable to enforce the newer Skill check. The update policy must still
preserve or surface local edits rather than silently losing them.

## Conflicts and open decisions

- The direction is to stage a newer bundle inside the recognized existing Skill
  directory, require agent-led scaffolding migration, and remove the staging
  directory after the canonical Skill has been brought to the CLI version.
- Define what “sibling Skills cannot simultaneously take effect” means for
  discovery systems that load Skills by directory, name, or trigger. The rule
  must not assume a host-agent behavior Doctidex cannot control.
- The compatibility rule is exact equality between the Skill version and the
  CLI version. An absent Skill version is treated as older than the current CLI
  version.
- Define the manifest field shape for the relative canonical Skill path.
- Define the exact commands that remain available when the Skill version does
  not match. `install`, `status`, and other commands that provide upgrade
  assistance are expected to remain available.
- Define whether `install` initializes an otherwise unmanaged workspace when it
  needs to record the Skill path, and how paths outside the workspace are
  handled.
- Define how repeated staging attempts, local edits, and an occupied staging
  directory are handled.

## Alternatives considered

### Keep the current occupied-destination behavior and improve prose

This avoids changing installation semantics and protects local edits, but it
does not provide programmatic compatibility checks or a reliable way to guide
agents through an existing installation after a CLI upgrade.

### Put the version in a separate manifest beside the Skill

A manifest could hold compatibility metadata without changing frontmatter, but
it would make the Skill's identity less self-describing and would not satisfy
the requested frontmatter record.

### Version the Skill directory and leave old copies selectable

Versioned directories make rollback possible, but they increase the chance that
multiple competing Skills are visible to an agent. This option is only viable
if the discovery and activation rule explicitly selects one effective copy.

## Confirmed direction and status

The user confirmed that the manifest remains at `formatVersion: 1`, that Skill
installation may initialize a workspace when recording the installation path
requires it, and that a Skill-version mismatch blocks ordinary commands while
leaving `install`, `status`, and other assistive commands available.

The issue is now `processing`. The confirmed direction is to record the
canonical Skill path in the manifest, stage a new bundle under the existing
Skill directory, guide the agent through scaffolding migration, and remove the
staging directory after the canonical Skill matches the CLI. Detailed solution
design is recorded separately in [design.md](design.md).

## High-level acceptance signals

- A newly built bundled Skill records the supplying CLI version in frontmatter.
- Compatibility checks can distinguish current, older, and unversioned legacy
  installations, with unversioned treated as older than the current CLI.
- Agent-facing guidance explains how to avoid activating competing sibling
  copies and how to recognize an installed Skill that needs attention.
- The approved update workflow is documented, tested, and preserves or
  explicitly surfaces local edits according to the accepted policy.
- The packaged Skill, CLI version output, and release metadata remain aligned.
