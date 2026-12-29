# Operation-level Git fetch depth

## Design summary

Doctidex will use a one-layer shallow fetch by default. A fetch depth is an
operation option that controls the Git acquisition performed for a reference.
It is not part of a reference identity, a workspace manifest, local binding
state, or installation ownership.

The option applies to commands that can fetch Git objects: `reference add`,
`reference update`, and `restore`. When omitted, the effective depth is `1`.
The option is passed only to fetches that actually need objects. If the desired
commit is already present in the bare cache, Doctidex reuses it and does not
perform another fetch or reinterpret the requested depth as a cache property.

An installed reference worktree remains pinned to its current detached `HEAD`.
Agents may enter it to inspect the pinned tree and obtain additional history
with Git operations that leave that `HEAD` commit unchanged. This can deepen
the shared backing cache without changing Doctidex reference state. The bundled
and user documentation will describe this as a history-enrichment workflow,
without encouraging ordinary development in the reference worktree.

## Domain language

### Fetch depth

The maximum number of commits Git requests along the fetched history for one
fetch operation. Depth `1` contains the selected commit and its tree without
requiring its parent history. A greater positive integer requests more history
from the fetched ref.

### Shallow cache

A Doctidex bare repository whose object graph has one or more shallow
boundaries created by depth-limited fetches. A cache can contain several
selected commits and several shallow boundaries. Shallow status is a property
of the local object store, not a workspace reference identity.

### History enrichment

A Git operation that makes additional objects or parent history available to an
installed reference while preserving the worktree's current detached `HEAD`
commit. History enrichment is local cache state. Doctidex does not record it in
the manifest or require it for a reference to remain valid.

## Command surface

The public syntax adds a depth option to fetch-triggering commands:

```text
doctidex reference add <url> <selector> [--record] [--depth <depth>]
doctidex reference update <url> <branch-or-tag> [--depth <depth>]
doctidex restore [--depth <depth>] [--ref <url> <selector> … | --direct | --all]
```

The option is invalid for `status`, `reference list`, and reference removal,
because those commands do not fetch objects. The parser accepts one depth
option per command. A positive integer requests that many history layers.
`full` and `0` are aliases for complete history. Missing, negative, non-integer,
non-finite, and other unrecognized values are rejected. Complete history also
remains available through direct Git history enrichment, such as an appropriate
`git fetch --deepen` or `git fetch --unshallow` operation in the installed
worktree.

The default effective depth is `1`. `--depth full` and `--depth 0` normalize to
the `full` mode. A command result does not need to echo the depth because it is
an invocation option rather than durable reference state. Diagnostics may
include the effective depth when a fetch fails.

## Fetch behavior

### Resolving a branch or tag

Doctidex first resolves the branch or tag to the advertised full commit ID.
It then fetches that ref into the repository cache with the requested depth.
The selected commit is retained under the existing Doctidex commit ref and is
used to create the detached worktree. Branch and tag resolution itself uses
`ls-remote` and does not download history.

### Fetching an explicit commit

Doctidex fetches the requested commit from the remote with the requested depth.
The commit must become available as a commit object. Its tree is sufficient for
the pinned worktree and for reading a committed `.doctidex/status.json` at that
commit. Parent history is not required unless the user or another tool asks
for it later. In `full` mode, Doctidex requests complete history instead of
passing a depth limit.

### Restoring a saved pin

Restore uses the same effective depth when a saved commit is missing from the
cache. If the commit is already present, restore does not fetch and does not
deepen the cache merely because the caller supplied a larger depth.

When the effective mode is `full` and the selected commit is missing from a
shallow cache, Doctidex must remove the shallow boundary as part of the fetch
operation before publishing the requested installation. A full request does
not trigger a fetch when the selected commit is already present. A positive
depth request keeps the bounded-fetch behavior and does not implicitly
unshallow an existing cache.

### Batches and recursive restore

All fetches caused by one command use that command's effective depth. A
recursive restore may fetch several repositories and commits, but each fetch
remains bounded by the same operation option. Reading a referenced manifest at
the selected commit does not require parent history, so shallow restore can
continue through the reference graph as long as each pinned commit is
obtainable.

## Cache and state invariants

- The reference identity remains the normalized repository locator, typed
  selector, and full pinned commit.
- `.doctidex/status.json` contains no fetch-depth field.
- `.doctidex/local/state.json` contains no fetch-depth field.
- Installation ownership and worktree paths do not depend on depth.
- A later command can use a different depth for a missing commit without
  creating a new reference identity.
- A direct history-enrichment operation can change the cache's available
  objects without changing the manifest, binding, link, or detached `HEAD`.
- A cache may remain shallow after a successful command. Doctidex does not
  silently replace a shallow fetch with a full fetch.

## Failure semantics

If the requested commit cannot be obtained with the selected depth, the
operation fails with the existing fetch diagnostic and identifies the affected
reference. It does not silently retry with full history, because that would
remove the latency bound selected by the default. The user can retry with a
larger depth or perform history enrichment in the installed worktree.

A failed shallow fetch may leave Git objects or shallow metadata in the bare
cache, as an ordinary Git fetch can. The transaction boundary still prevents a
failed reference operation from publishing a new binding or manifest update.

If a user performs history enrichment and changes the worktree's `HEAD`, the
existing worktree verification reports a conflict. Preserving the expected
commit remains the boundary for safe local Git operations.

## Representative cases

1. A new branch reference with no option fetches depth `1`, creates the pinned
   worktree, and records only the URL, selector, and commit.
2. `--depth 0` and `--depth full` request complete history and behave the same
   way for cache acquisition.
3. A restore of the same pin in another workspace reuses the existing cache
   object without changing its depth or recording a depth value.
4. A user needing parent history enters the installed worktree, records the
   current `HEAD`, runs a Git fetch that deepens history, and confirms `HEAD`
   remains the same commit. Doctidex state remains unchanged.
5. A depth-`1` fetch cannot satisfy a later operation that needs an unavailable
   object. The user retries with a greater depth or enriches history manually.
6. A recursive restore fetches each missing pinned commit at depth `1` by
   default and reads each pinned manifest without requiring full history.

## Documentation and tests

The CLI reference will document the option, default, accepted values, and
commands that accept it. The reference workflow guide will explain that depth
is acquisition-only and is not recorded. The workspace guide and bundled Skill
will explain history enrichment in an installed reference worktree, with the
condition that its current detached `HEAD` commit must remain unchanged.

Tests will cover default depth `1`, explicit positive depths, `full` and `0`
aliases, invalid values, all fetch-triggering command paths, reuse of an
existing cache without a refetch, full acquisition from an existing shallow
cache, recursive shallow restore, absent-history diagnostics, unchanged
manifest state, and history enrichment that preserves `HEAD`. Package
acceptance will verify the bundled guidance and CLI reference are included in
the installed Skill.

## Implementation authorization

This is the detailed solution design for the processing issue. Implementation
has not started. Begin code and documentation changes after the user reviews
and authorizes this design.
