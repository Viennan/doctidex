# Implementation record

## Authorization

The user reviewed `design.md` and authorized implementation. The design was
updated before implementation to leave Skill compatibility checks scoped to the
owning root. A referenced worktree's committed Skill metadata remains external
context and is not compared with the CLI operating the owning root.

After implementation, the user identified an ambiguity in the bundled wording
about referenced worktrees. The design is being revised so that the owning
root's Skill governs Doctidex CLI operations, while the referenced worktree's
own applicable `AGENTS.md` files and Skills remain required context for reading
or evaluating its contents.

## Delivered behavior

- Added an optional `skill.path` field to version 1 manifests. The field stores
  one normalized workspace-relative canonical Skill directory.
- Added Skill frontmatter version materialization from `package.json` during
  builds and source-run installation.
- Added owning-root Skill compatibility inspection with `matched`, `legacy`,
  `mismatched`, `missing`, `unrecognized`, `unregistered`, and
  `matched-with-staging` states.
- Blocked reference mutations when the owning root's Skill is not compatible.
  `status`, `reference list`, `install`, help, and version remain available for
  diagnosis and upgrade work.
- Made `install` initialize an eligible workspace when it records the Skill
  path, preserve the old canonical bundle during upgrades, and stage the new
  bundle under `<canonical>/<cli-version>/`.
- Added agent-facing migration guidance to the bundled entry Skill and its
  scaffolding workflow.
- Kept referenced-worktree Skill metadata outside the active compatibility
  check.

## Important implementation choices

The Skill version is a compatibility declaration and does not act as a content
hash. A same-version installation with local edits is accepted. The CLI stages
an upgrade but does not merge files, modify `AGENTS.md`, or remove the staging
directory. Those actions require agent judgment during scaffolding migration.

The manifest stays at `formatVersion: 1`, so older CLIs may ignore the optional
Skill field. This is the intentional compatibility consequence of preserving
the manifest format.

The package build adds `skill.mjs` to the distributed modules because both the
CLI and build need one package-version source. The source bundle keeps a
placeholder that the copy step replaces with the package version.

## Verification

```text
npm run typecheck
npm test
npm run test:alpha
```

All checks passed. The workspace suite includes fresh Skill initialization,
version mismatch staging and migration, blocked writes with assistive reads,
and a referenced worktree carrying a different Skill version.

## Completion

The user approved the final wording and requested implemented status after the
referenced-worktree guidance was narrowed to reading and evaluating external
content. Documentation synchronization is complete. Completed at
2026-12-29 09:05:51 UTC.
