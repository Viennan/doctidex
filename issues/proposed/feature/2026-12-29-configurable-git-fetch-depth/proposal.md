# Configurable Git fetch depth

## Original request

Add a `--depth` parameter that controls how much Git history Doctidex fetches
when it obtains a reference. The default must remain full history, consistent
with ordinary `git clone` and `git fetch` behavior. Doctidex must not treat the
chosen fetch depth as part of a reference's state and must not record it in the
workspace manifest or another reference identity.

Update the relevant documentation to tell users and agents that they may enter
an installed reference worktree and run Git operations that do not change its
current `HEAD` commit hash. This includes fetching deeper commit history after
a shallow fetch. The guidance should connect that workflow to the new depth
option.

## Current problem

Doctidex invokes `git fetch` without a depth option when it resolves or restores
references. A newly populated bare cache can therefore fetch a large amount of
history before creating the pinned worktree. The current reference model stores
the remote locator, selector, and exact commit, but has no fetch-depth field.
That separation should remain intact so a depth choice affects acquisition
costs without changing which commit a workspace records or restores.

The installed worktree is detached at its pinned commit. Existing validation
already checks that the worktree `HEAD` remains the expected commit. The product
documentation does not currently explain that users may inspect or enrich Git
objects in such a worktree as long as they preserve that `HEAD` commit hash.

## Feasibility and impact

The change affects the public CLI command contract, Git fetch invocation and
cache behavior, argument validation, user and bundled documentation, and tests
for shallow acquisition, default behavior, restoration, and worktree
validation. The affected fetch paths include resolving branches or tags,
fetching an explicitly pinned commit, and restoring a missing installation.

The existing reference identity and manifest format can remain unchanged if
depth is treated as an operation option rather than persisted state. A shallow
fetch can leave a requested commit unavailable when the depth does not reach
it, so the command must report that failure clearly. A later fetch with greater
depth can enrich the existing bare repository without changing the recorded
pin. Git operations performed directly in an installed worktree may update its
object database or remote-tracking data while leaving `HEAD` unchanged, which
needs explicit compatibility and documentation review.

## Conflicts and open decisions

- Decide which commands accept `--depth` and how the option is applied when a
  reference is already present in the cache.
- Define accepted values and error behavior for zero, negative, non-integer,
  and very large depths.
- Decide whether a later command with a greater depth should automatically
  deepen an existing cache or whether users should perform that Git operation
  themselves.
- Define how the CLI distinguishes a shallow object database from a complete
  one without recording depth as workspace state.
- Clarify which direct Git operations are safe in an installed worktree. The
  requested documentation boundary is that the current `HEAD` commit hash must
  not change.

## Alternatives considered

### Keep full fetches and rely on users to manage Git caches

This preserves the current behavior and avoids a new option, but it does not
address slow or expensive first-time acquisition of large repositories.

### Always use shallow fetches

Always fetching a limited history could reduce latency, but it would change the
current default and could make pinned commits or recursive manifest inspection
unavailable without an additional recovery path.

### Make depth a recorded property of each reference

Persisting depth would make acquisition reproducible as an operational detail,
but it would change the reference state model and could make a later deepening
operation appear to change the reference itself. The request explicitly keeps
depth outside Doctidex reference state.

## Direction and status

The user explicitly requested a proposed issue for an optional depth-controlled
fetch with full-history default, no depth persistence, and documentation of
safe Git operations in installed worktrees. The issue remains `proposed` while
the command scope, validation rules, and deepening behavior are developed.

## High-level acceptance signals

- The supported command surface accepts `--depth` according to the approved
  design and defaults to full history when omitted.
- A shallow fetch can reduce acquisition work without changing the recorded
  URL, selector, or commit identity.
- The manifest and local reference state contain no fetch-depth field.
- Missing history and invalid depth input produce clear diagnostics, and a
  later deeper fetch can make required history available without changing the
  pinned `HEAD`.
- User and bundled guidance explain how to run Git operations in an installed
  worktree while preserving its current `HEAD` commit hash.
