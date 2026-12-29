# Implementation record

## Authorization

The user authorized implementation after changing the default fetch behavior to
one history layer and adding `--depth full` and `--depth 0` as complete-history
aliases.

## Delivered behavior

- Added operation-level fetch depth to `reference add`, `reference update`, and
  `restore`.
- Made the default fetch depth `1`.
- Added positive integer depths, `full`, and `0` parsing with diagnostics for
  invalid values.
- Kept depth out of the manifest, local state, reference identity, and
  installation ownership.
- Reused cache objects without fetching again when the selected commit already
  exists.
- Used full-fetch behavior to remove an existing shallow boundary when a
  requested commit is missing from a shallow cache.
- Kept failed shallow fetches from silently retrying with full history.
- Documented local history enrichment from an installed reference worktree
  while preserving its detached `HEAD` commit.

## Important implementation choices

`full` and `0` normalize to one internal full-history mode. A full request only
fetches when the selected commit is missing. This preserves cache reuse and
keeps depth an acquisition option rather than a cache-wide state transition for
already available pins.

All fetches caused by one command receive the same depth. Recursive restore
continues to read pinned manifests from the selected commit without requiring
parent history.

## Verification

```text
npm run typecheck
npm test
npm run test:alpha
git diff --check
```

All checks passed. The workspace suite now has 34 passing tests and covers
default depth `1`, explicit bounded depths, complete-history aliases, full
acquisition from an existing shallow cache, update and restore, invalid input,
and unchanged reference state.

## Completion

The user approved the implementation and requested implemented status. User and
bundled documentation are synchronized with the final depth semantics.
Completed at 2026-12-29 10:48:07 UTC.
