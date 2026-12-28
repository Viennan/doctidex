# Doctidex v3 Solution Design

The user confirmed the direction in the [vision proposal](proposal.md), reviewed revisions to the design, and authorized implementation. [Implementation record](impl-info.md)

## Design overview

Doctidex separates a workspace's portable record of references from the references currently available on disk. Agents can start work with any subset of the recorded references and load more when needed. The TypeScript CLI resolves Git revisions, installs commit-pinned worktrees, and builds links that agents can explore with ordinary filesystem tools. A single bundled Skill explains the model and CLI and helps agents create scaffolding suited to their workspace.

Three locations have distinct responsibilities.

| Location | Responsibility |
| --- | --- |
| A workspace's `.doctidex/status.json` | The workspace's recorded direct references and their exact commits, whether or not they are loaded. |
| The root workspace's `.doctidex/share/git/` | The Git worktrees shared by that root and its referenced workspaces. Each referenced workspace has its own view of loaded outgoing references under its own `.doctidex/share/git/`. |
| The home cache's `share/git/` | Bare Git repositories supplying objects for worktrees across root workspaces on the machine. The home directory defaults to `$HOME/.doctidex` and can be set through `DOCTIDEX_HOME`. |

## Domain language

| Term | Meaning and invariants |
| --- | --- |
| **Workspace** | A directory from which users or agents work. Its canonical path identifies it locally. A valid Doctidex manifest makes it a **managed workspace**, including when its reference directories are absent. A workspace can belong to a Git working tree or be an ordinary directory. |
| **Root workspace** | The workspace whose direct references start a reference graph. It owns that graph's local installations and its temporary references. The root can change its own recorded references through the CLI. |
| **Referenced workspace** | A commit-pinned external reference whose committed contents include a valid Doctidex manifest. Its outgoing references come from that commit. Its local link view belongs to the root that installed it. |
| **Workspace context** | The selected workspace or installed leaf, together with its owning root. Selection determines whose references a command addresses. Ownership determines where the command coordinates and publishes changes. |
| **Repository identity** | The normalized remote host, owner or namespace, and repository name. It identifies a Git repository independently of the HTTP(S) or SSH locator used to reach it. |
| **Revision selector** | A branch name, tag name, or full commit ID within a repository. Selector kind is part of its identity. Resolving a branch or tag yields a commit at that point in time. |
| **Reference** | An outgoing relationship from one workspace to a repository with a revision selector and a resolved commit. Within the declaring workspace, the pair of repository identity and selector identifies the relationship. A **recorded reference** is in its manifest. A **temporary reference** belongs to the root's local state and is omitted from distribution. |
| **Loaded reference** | A reference published in the declaring workspace's local view that can be followed to its pinned installation. A recorded reference can be **unloaded** because it has never been restored or its local binding or installation was removed. |
| **Installation** | A detached Git worktree for a particular repository identity and commit in one root workspace. Several references in that root can target the same installation. Its checkout is treated as a snapshot for inspection. |
| **Reference link** | A generated filesystem link in a workspace's reference view. It exposes an installation at the path for that workspace's selector. A link can be regenerated from the corresponding reference. |
| **Orphan installation** | A root-owned installation that cannot be reached from the root by following loaded references. A disconnected cycle is orphaned even when its members still link to each other. An unloaded declaration does not keep its target installed. |
| **Home cache entry** | The bare repository for a repository identity under the effective Doctidex home directory. It supplies Git objects to installations owned by different roots. |

A Git repository can play different roles in different contexts. An editable checkout used as a root and a worktree at a commit of the same repository are distinct. A cycle back to that repository can target its pinned installation, whose contents and outgoing references are stable for that commit.

## Portable state and workspace recognition

The manifest is a regular, versioned JSON file. It carries direct references only. Each entry contains a credential-free Git locator, the selector kind and value, and a full resolved commit ID in the repository's object format. The repository identity is derived from the locator consistently. A commit selector's value and resolved commit must agree. Branch and tag values are literal names in their respective Git namespaces. A consumer can record both a branch and a tag with the same name.

The following example records a tag and the commit it resolved to when the reference was recorded.

```json
{
  "formatVersion": 1,
  "references": [
    {
      "url": "https://github.com/Viennan/doctidex.git",
      "selector": { "kind": "tag", "value": "v3.0.0" },
      "commit": "0123456789abcdef0123456789abcdef01234567"
    }
  ]
}
```

Keep the format version independent of the CLI release version. An empty reference collection is valid. Entries have a deterministic order so a change in one reference produces a reviewable Git diff. Absolute local paths, checkout locations, cache paths, temporary references, and materialization progress live outside the portable manifest.

| Manifest condition | CLI interpretation |
| --- | --- |
| Neither a manifest nor state indicating a prior Doctidex operation | Unmanaged. An eligible write command can initialize the workspace if the reserved paths are available. |
| Supported format and valid references | Managed, even when some or all references are unloaded. Report loaded, unloaded, and conflicting references separately from manifest validity. |
| Invalid JSON, duplicate reference keys, invalid entries, a missing manifest in previously managed state, or a conflict at a reserved path | Invalid. Report the offending file, entry, or path and preserve existing data. |
| Recognizable manifest with an unsupported version | Unsupported. Report the version and preserve the manifest. |
| Interrupted managed operation | Recover using the local operation record before further writes. Report recovery needed on inspection when a coherent view cannot be shown. |

For a Git workspace, the CLI maintains ignore rules scoped to that workspace for `.doctidex/share/` and machine-local state under `.doctidex/local/`. The manifest must be eligible for tracking and included when users distribute the workspace through Git. The CLI reports an untracked or ignored manifest and guides users to include it in version control. Staging and committing remain user-controlled. An ordinary directory uses the same manifest contract and distributes that file with its other workspace files.

An absent worktree or link is normal unloaded state. `status` and `reference list` report it without failing or attempting to fetch the object. A present link that points to the wrong commit or an occupied managed path is a conflict. A fetch or validation failure for a reference explicitly selected for restoration is reported for that operation. Unselected unloaded references do not affect the result.

When expanding a pinned commit, read its manifest from the committed tree. A repository without a manifest is an ordinary leaf. A present manifest that is invalid or unsupported is an error when inspecting that context or expanding its outgoing references. Restoring a direct reference does not require opening the target's manifest. Before writing generated links, check that the destination in that checkout is available. Report tracked contents at generated paths, or a symlink in place of the manifest or its containing directory, as conflicts where they affect the operation.

## Repository identity and paths

### Repository identity and revision selection

Recognize hosted Git URLs in HTTP(S), SSH URL, and SSH SCP syntax. For example, `https://github.com/Viennan/doctidex.git` and `git@github.com:Viennan/doctidex.git` identify the same repository. Normalize the hostname, scheme-default ports, and the conventional final `.git` suffix. Preserve path spelling and non-default ports. A Git username or credentials are transport details. Distinct hosts, paths, and non-default ports remain distinct unless an equivalent identity is established by these rules. Host aliases, mirrors, and provider-specific case rules are outside this initial equivalence contract.

Allow Git to use its configuration and authentication when accessing the remote. An equivalent HTTPS-to-SSH rewrite retains the same repository identity and cache entry. The identity comes from the repository locator and the normalization contract, independently of the spelling Git includes in diagnostic output. Restore can use a locally cached commit. If it must fetch, it must obtain the saved commit exactly. Moving a branch or tag cannot change the result of restoring it.

### Filesystem layout

The effective Doctidex home directory comes from `DOCTIDEX_HOME` when set, and from `$HOME/.doctidex` otherwise. Its cache uses `share/git/<host>/<owner>/<repository>/`. The root stores a single installation per repository and commit at `.doctidex/share/git/<host>/<owner>/<repository>/<commit>/`. A full commit reference from the root can use that directory directly. A referenced workspace uses a link at the same commit-relative path in its own view, pointing to the root installation.

Preserve each internal slash in a branch or tag as a directory separator. Create real directories for intermediate components and place the reference link at the final component. The qualified path prefixes the first component with `branch~` or `tag~` and appends `~` to the final component. For example, branch `release/v3` uses `branch~release/v3~`. Branch `release` uses `branch~release~`, so the shorter branch can coexist with its longer counterpart even when their pins were recorded at different times. The CLI reports this stable qualified path.

Also publish short paths such as `release/v3` or `v3.0.0` when each component is safe and the path is unambiguous in the declaring workspace. Omit a short path if branch and tag names collide, if it needs a path already reserved for a commit or qualified link, or if one short path would be an ancestor of another. Determine these collisions from known declarations, including unloaded ones, so loading a reference does not change which short paths are eligible. Qualified paths remain available in each case.

Encode special characters component by component and encode any trailing slash as a literal `%2F` suffix rather than treating it as an empty directory component. Validate Git selectors before projecting paths. Git rejects a branch or tag ending in a slash, so such an input receives an invalid-selector diagnostic. Encode repository namespaces with multiple components into the owner field. Detect collisions under the destination filesystem's case and name equivalence rules before writing. Never create children through an existing link or replace an occupied path of unknown ownership. Reference links are relative and target installations within the owning root's managed tree.

## On-demand restoration

Restore loads references in the selected workspace context and publishes their bindings through the owning root. At the root, the direct reference set consists of its portable records and any surviving temporary declarations. In a referenced workspace, the direct reference set comes from its pinned manifest. Restore leaves the declarations intact and preserves already loaded references outside the requested scope.

| Mode | References loaded |
| --- | --- |
| One or more `--ref <url> <selector>` arguments | Only the named direct references in the selected context. Resolve all requested keys in a single batch. |
| `--direct` (default) | All direct references in that context. Do not expand their target manifests. |
| `--all` | All direct references in that context and all references reachable from those targets through committed manifests. This can start inside a referenced workspace. |

Plan and validate one batch for the requested scope. Fetch or reuse the exact pinned commits, prepare missing installations, and publish the requested bindings together. Report failures with the declaring workspace, selector, and pin. A missing pinned commit never falls back to the current branch or tag. A failed batch preserves previously loaded bindings. Installations and links outside the requested scope need no downloads or manifest traversal. If a selected key has conflicting recorded and temporary pins, show both and allow the temporary declaration to be removed explicitly.

For recursive restore, first queue the selected context's direct references. Retain each edge even if its target has already been visited. Expand each target manifest at most once by repository identity and commit, and reuse the same root installation wherever that key occurs. Existing installations bypass checkout creation. Expand committed manifests even when their references have never been loaded. A cycle reaching the Git repository of an editable root targets a pinned installation, preserving the difference between the editable root and the committed snapshot.

For example, `A@a1` and `B@b1` each declare `Guide` on branch `main`, pinned at `g1` and `g2` respectively. Restoring only the root's direct references loads A and B. Running `restore --all` from A loads the references reachable from A, including Guide at `g1`. B's Guide stays unloaded unless B is itself reachable from A. When both Guide pins are loaded, A and B have their own links to the two root worktrees. If A and B reference each other, both edges remain visible and each committed manifest is expanded once per batch.

## Removal and orphan cleanup

Removal controls local availability. It never fetches objects or loads an unloaded declaration. Selected removal addresses the current context. Bulk removal modes require selecting the root explicitly or running in the root context, since their effects span its shared installations.

| Mode | Effect |
| --- | --- |
| One or more `--ref <url> <selector>` arguments | Unload the named direct references from the selected context. Remove a selected temporary declaration from root-local state. An already unloaded recorded reference is a successful no-op. |
| `--keep-direct` | Keep the root's currently loaded direct references and their target installations. Unload descendant bindings and remove installations outside that retained set. Leave any already unloaded direct reference unloaded. |
| `--all-temporary` | Remove every temporary declaration from the selected root's local state, including unloaded ones, and unpublish its temporary bindings. Preserve recorded declarations and their loaded bindings. |
| `--all` | Unload every reference owned by the root and remove all its generated installations and temporary declarations. |
| `--auto` | Remove all orphan installations and their outgoing generated links. Leave the root's reachable loaded graph intact. |

All removal modes preserve `status.json` by default. Optional `--forget` with selected removal at the root deliberately deletes the selected recorded declarations. Use `--temporary` with a selected removal to discard a conflicting root-local temporary declaration while keeping the recorded pin. A referenced workspace's manifest stays as committed.

Selected removal and `--all-temporary` unpublish the affected bindings. Any installations orphaned by either operation can be reclaimed with `--auto`. A target needed by another loaded reference remains usable. A root reference by full commit may use the physical installation path as its browse path. Its removal unpublishes the reference even if that directory is still visible because another binding needs it or until orphan cleanup reclaims it. The published binding and its verified target establish availability.

For automatic cleanup, mark installations reachable from the root through loaded bindings and sweep root-owned installations outside that set. An unloaded declaration cannot keep a worktree alive. This also collects cycles disconnected by an earlier removal. Inspect affected worktrees and managed paths before pruning. Report modified checkouts or ambiguous ownership and preserve the affected files. Cleanup never prunes the bare home cache.

## Graph reuse and batching

Track loaded bindings and owned installations in root-local state. Use this graph for local inspection and cleanup, and validate the bindings the operation relies on against disk. Missing links or worktrees make those bindings unloaded. Conflicting links and ambiguous ownership block affected destructive operations. Cleanup traverses the local graph without opening or fetching unloaded targets.

Compute only the scope the caller requested. Listing a context or restoring selected direct references does not traverse descendants. For recursive work, parse each pinned manifest once per batch. Reuse successfully read declarations across commands by repository identity and full commit ID, including a verified absence of a manifest. Read the editable root's manifest again when it changes. A missing object or failed fetch does not cache a leaf result. Keep parsed declarations separate from the local availability index so a cached manifest never implies its links are loaded.

Deduplicate requested keys, group missing Git objects by repository, and reuse installations across all selections in one restore. Use one plan and publication per batch so restoring several references together avoids repeated discovery, traversal, and workspace updates. Refresh local ownership and the affected bindings before publication when the starting state has changed.

The Node.js comparison supports separating exact restoration records from generated installations and using links for visibility. npm's linked install strategy stores installations centrally and links them into place. Doctidex follows each workspace's pins and loads only the scope requested by an agent. [npm lockfile](https://docs.npmjs.com/cli/v11/configuring-npm/package-lock-json) · [npm install strategies](https://docs.npmjs.com/cli/v11/commands/npm-install#install-strategy)

## Workspace context and safe initialization

Context resolution is read-only. It yields the selected directory, the canonical path of the owning root, and whether the selection is a root, a referenced workspace, or an installed leaf. Commands work from the physical directory after resolving symlinks. Git working-tree boundaries are determined from the selected path with Git, independently of environment overrides that redirect Git to another checkout. Bare repositories and Git administrative directories are ineligible as workspaces.

### Resolve the selected directory and root

1. **Choose a starting path.** Global `--workspace <directory>` selects an existing directory exactly, relative to the caller's working directory if given as a relative path. It can point to the top of a known installation through a reference link. An explicit selection never falls back to a parent and never creates the named workspace directory. Without this option, start from the current working directory and allow discovery.
2. **Check for a managed installation before ordinary discovery.** Inspect the physical ancestors for a candidate root's managed share path, crossing the installed checkout's Git boundary for this ownership check. Verify the candidate root's manifest and local ownership record for the containing installation. Confirm that the recorded canonical path, backing Git worktree, and pinned commit agree. The matched installation supplies the selected context, and its recorded owner is the root. A verified link and its physical checkout select the same context. If the path lies in a managed share and ownership cannot be verified, report the conflict and stop. A path in an owned installation is never eligible for initialization as a new root. With `--workspace`, the selected path must be the installation root itself to select that context explicitly.
3. **For an explicit ordinary directory, inspect that directory only.** An existing valid manifest identifies the root at that exact path. A fresh directory is eligible for initialization there, including a deliberately selected subdirectory of a Git working tree. If it is inside a Git working tree, that tree is used to check tracking and maintain ignore rules scoped to the selected directory.
4. **For implicit discovery in a Git working tree, search up to its root.** Start from the current directory and inspect each ancestor through the nearest Git working tree's root, inclusive. The first valid manifest identifies the selected workspace and the owning root. A malformed or unsupported candidate stops discovery and is reported. Do not cross the Git working-tree root into an enclosing checkout or ordinary workspace. If no candidate exists, implicit initialization is eligible only when the current directory is the Git working-tree root itself. From a fresh Git subdirectory, report the candidate checkout root and require an exact `--workspace` selection or execution from that root.
5. **For implicit discovery outside Git, search ordinary ancestors.** Use the nearest valid manifest on the physical ancestor chain. Stop at an invalid candidate instead of skipping it. Exclude the filesystem root and the user's home directory from discovery and initialization. The default home cache uses `$HOME/.doctidex`; its presence must not select the home directory as a workspace or prevent work in directories beneath it. If the ancestor search finds no workspace, the current directory is the only implicit initialization candidate.

For an independent workspace, its selected directory is also its owning root. For a referenced workspace, an installed leaf, or a subdirectory within either, the owning root comes from verified installation ownership, never by inferring it from the Git remote name or the nearest nested manifest. A retained orphan can be inspected, but restoring from it requires first loading a path to it from its owning root. Otherwise the newly loaded references would remain disconnected.

| Invocation | Selected context or outcome |
| --- | --- |
| In `/work/notes/topic` outside Git with a valid `/work/notes/.doctidex/status.json` | Root `/work/notes`. |
| In `/work/notes/topic` outside Git with no managed ancestor | Only `/work/notes/topic` is eligible for implicit initialization. |
| In `/work/project/src` with a valid manifest at the Git root `/work/project` | Root `/work/project`, unless a closer candidate exists within that working tree. |
| In `/work/project/src` in an unmanaged Git working tree | No implicit initialization. From that directory, `--workspace ..` can explicitly select the Git root, and `--workspace .` can deliberately select `src`. |
| In a separate Git checkout nested under an existing ordinary workspace | The inner checkout is discovered within its own working-tree boundary. The outer workspace is not selected implicitly. |
| In a verified installation reached through a branch or tag link | The installed commit supplies the context and the registered owner supplies the root. |

### Initialize only for an eligible write

The first successful `reference add` can initialize a fresh workspace as part of installing the reference. Help, Skill installation, status, listing, restoration, and removal do not create `.doctidex/` in an unmanaged directory. A missing manifest alongside unexplained or previously managed contents is an error to inspect, rather than an invitation to initialize over them.

Before publication, check the command arguments, destination, reachable Git context, and reserved paths. Reject overlap between workspace-managed storage and the effective home cache, writes into Git administrative areas, and writes through symlinks at reserved metadata or generated paths. Resolve the reference before publishing initialization. Under coordination keyed to the canonical root, recheck the selection, ownership, and path conditions before writing. If any changed during discovery or preparation, stop with a diagnostic. A failed first add leaves no initialized workspace behind. An interrupted publication follows the same recovery rules as other managed writes.

## CLI behavior

A referenced workspace can inspect and restore its own references and unload selected local bindings. This changes the root-owned local view of that commit. Other paths to the same installation see the same view. Only a root can add or update root declarations, forget recorded references, or remove references in bulk. Diagnostics show both the selected context and the owning root when they differ.

The initial command surface uses typed selectors such as `branch:main`, `tag:v3.0.0`, and `commit:<full-id>`. See the [CLI Reference](../../../../docs/user/cli.md) for the current command interface and results.

| Command | Proposed behavior |
| --- | --- |
| `doctidex --help` | Shows command and argument help, how to install the bundled Skill, its default location, and the instruction to read the installed `SKILL.md` before using Doctidex in a workspace. Works before initialization. |
| `doctidex install [--path <directory>]` | Installs the single bundled Skill in a stable subdirectory, defaulting to `.agents/skills/` relative to the invocation directory. Run it from the intended workspace or supply the destination. It can run independently of Git, the workspace manifest, and the home cache. Preserve unrelated Skills and report an unmanaged destination conflict. An imported snapshot cannot be an installation target. |
| `doctidex status` | Reports workspace recognition, selected context, owning root where applicable, and local availability or conflicts. It can inspect a fresh, invalid, or unsupported workspace without initializing it. |
| `doctidex reference list` | Lists direct references of the selected context, their kinds and commits, whether each is recorded or temporary, and their availability. Reports usable paths for loaded references and preserves unloaded records in the result. |
| `doctidex reference add <url> <selector> [--record]` | Installs a reference and implicitly initializes a fresh root when necessary. A new reference is temporary by default. `--record` adds it to the manifest or promotes an existing temporary reference at the same pin. Repeating an add preserves an existing pin and its recorded status. |
| `doctidex reference update <url> <branch-or-tag>` | Resolves an existing branch or tag reference again. Updates that reference's pin while retaining its recorded or temporary status. Use a separate commit reference to keep an earlier pin visible independently. |
| `doctidex reference remove --ref <url> <selector> …` | Unloads an explicit batch. Optional `--forget` or `--temporary` has the meaning defined in [Removal and orphan cleanup](#removal-and-orphan-cleanup). |
| `doctidex reference remove --keep-direct\|--all-temporary\|--all\|--auto` | Runs one bulk removal mode on the selected root. Requires an explicit mode. |
| `doctidex restore [--ref <url> <selector> … \| --direct \| --all]` | Loads the requested scope of the selected context, defaulting to direct references. Reports an unmanaged workspace without creating a manifest. |

Resolve `DOCTIDEX_HOME` or its `$HOME/.doctidex` default only when needed. The CLI initializes a missing cache as part of an operation that needs it. A configured path takes precedence. Report an unusable path rather than switching to a different cache. Help, Skill installation, and inspection of portable metadata can work without it. The local state records the cache locations used by existing worktrees so a change to `DOCTIDEX_HOME` cannot silently reassign them.

## Managed writes, concurrency, and recovery

All Doctidex writes go through the TypeScript CLI. Separate manifest validation and reference graph planning from Git access, filesystem inspection, and publication. The root's private state under `.doctidex/local/` records temporary declarations, published bindings, installation ownership, and unfinished changes. A portable copy excludes this state. In-place recovery uses it to preserve local intent and identify what the CLI owns.

- **Workspace coordination.** Serialize mutations per canonical root, including races during implicit initialization and operations issued from different nested contexts. CLI readers use the same coordination boundary and see a coherent state before or after a successful write, or receive a diagnostic if recovery is necessary. Select a coordination mechanism that can protect a fresh root before creating `.doctidex/`, independently of the configured home cache. Revalidate the selected context and owning root after acquiring coordination.
- **Cache coordination.** Coordinate writes to the same bare repository across roots. Take the root's coordination boundary before entering cache operations, acquire at most one cache entry at a time, and release it before visiting a different repository. Cache operations do not acquire workspace coordination. Concurrent roots can reuse objects without reassigning each other's installations.
- **Publication.** Validate the affected graph and check occupied destinations. Record the before and intended states and ownership of pending filesystem changes before altering the workspace. Prepare missing installations before switching visible links. Mark the operation ready to publish, apply changes to declarations where requested and publish the affected local bindings, then mark the operation complete. Verify agreement for the requested scope without demanding that other declarations be loaded. Replace each file or link as a unit. Ordinary filesystem readers outside Doctidex coordination can observe links changing across a multi-reference operation.
- **Recovery.** Failures during preparation leave existing references usable. Recovery abandons incomplete preparation and finishes operations that were marked ready to publish. Verify each affected path against the recorded before or intended state, and stop with a diagnostic when an external edit or unrecognized artifact conflicts with either. New writes reconcile pending changes first. Remove generated artifacts only when ownership can be verified. Downloaded Git objects may remain in the cache after an unsuccessful workspace operation.

For example, concurrent commands adding two different recorded references to the same root must preserve both updates. If a restore process stops after publishing one link, another CLI process must see recovery needed or a coherent recovered view. If another root needs the same Git objects during that operation, it can reuse the cache and keeps its own independent manifest and worktrees.

## Bundled Skill and documentation

Ship one English Skill with a short `SKILL.md` entry point. It explains the workspace model before command options and routes agents to optional bundled guidance by task. Show agents how to list the current context's declarations, decide which references are useful, and restore several in one call. Explain that an unloaded reference is normal and show when a recursive restore is useful. CLI guidance also covers explicit workspace selection, implicit initialization, unloading and cleanup, and failures to obtain a requested pin. Its examples are usable without repository source or project-specific context.

The repository's user and design documentation are the detailed reference. User documentation separates onboarding, reference workflows, and command lookup. Design documentation defines the domain, state transitions, and consistency boundaries. Development documentation owns contributor workflows and mappings from concepts to source code.

Package the complete `docs/user/` and `docs/design/` trees inside the Skill, preserving their relative links. Keep the Skill entry and its workflow guidance focused on applying the model to the task. Link to the packaged documentation for full behavior. The installed copies come from the repository documentation in the same package build.

The Skill introduces scaffolding and external references as two parts of the workspace model. Its scaffolding guide defines the `AGENTS.md` hierarchy and inheritance, placement and organization of guidance, and how to make evidence-led changes within the workspace's granted authority. A standalone builder template gives agents a starting point for a workspace-local maintenance Skill. The target workspace chooses its own naming and language. The bundled guidance explains these mechanisms without relying on this repository's internal builder. The CLI installs the bundled files and manages reference state. Agents and workspace owners decide and maintain the local guidance.

Managed Skills, including the local builder, use a documented workspace-specific prefix. The workspace checks for prefix and full-name collisions in the agent's discovery scope. The Skill directory and frontmatter name match.

The [Design Reference](../../../../docs/design/README.md) owns the current workspace model, manifest semantics, and reference invariants. The user documentation and bundled Skill use the same terminology at their respective levels of detail. The CLI help and bundled Skill are distributed together so users can discover guidance matching the installed version.

## Test facilities

Build the initial test facilities as part of this issue's implementation. The TypeScript unit suite and the final end-to-end alpha acceptance workflow follow the repository's [test isolation rules](../../../../.agents/skills/doctidex-code-development/SKILL.md#test-environment-isolation). Give side-effecting runs their own directory under the repository's Git-ignored `.tmp/`. Use reusable TypeScript fixtures where setup needs disposable Git repositories, workspaces, or coordinated subprocesses.

The test setup prepares fixture-local environment paths and always supplies an explicit `DOCTIDEX_HOME` to Doctidex, including at alpha acceptance. Verify that the fixture paths resolve inside the run directory before launching a side-effecting test. Verify default home-path resolution separately with a write-free unit test. Keep tests and their isolation rules together as the facilities evolve.

## Verification scenarios

Design end-to-end tests from these outcomes through the CLI. Use local Git repositories and Git URL rewriting for fixtures that exercise the normal remote URL inputs without a public network dependency.

1. Help, Skill installation, and inspection work without initializing a workspace. A first successful add selects the expected directory in both Git and ordinary workspaces. Git ignore rules affect only that workspace, and tracking diagnostics identify its manifest.
2. Explicit selection uses exactly the given directory. Ordinary and Git discovery select the nearest valid candidate within the allowed boundary. A fresh Git subdirectory, malformed nearer candidate, unowned share path, symlink at a reserved path, or failed first add creates no workspace at an unintended path. The default home cache does not shadow ordinary workspace discovery below the user's home.
3. A distributed manifest with absent or manually removed reference materializations remains valid. Listing reports unloaded references successfully. Selected, direct, and recursive restore load only the requested scope. Tests include a missing object outside the selected scope and test that a requested missing object preserves the pin and existing bindings.
4. Root and nested invocations can batch restores. Shared descendants reuse one installation per pin, each committed manifest is expanded once per batch, and two contexts with different pins for the same branch have distinct links. Invoking through a link still reports the correct root. A recursive cycle, including one that returns to a pinned copy of the editable root repository, terminates.
5. Selected removal makes a recorded reference unloaded while retaining its declaration. It can be restored again after either a selected removal or a bulk removal. Keep-direct retains only loaded direct bindings and their installations. Removing all temporary references clears loaded and unloaded temporary declarations, preserves the recorded bindings that share their installations, and leaves newly orphaned worktrees eligible for cleanup. Automatic cleanup collects a disconnected cycle and preserves shared reachable targets, dirty checkouts, and the home cache. Remove-all leaves the workspace manifest available for later restore.
6. Branch and tag paths preserve intermediate directory components. Same-name branch/tag selectors and names with a prefix conflict have distinct qualified paths. Trailing-slash Git names are rejected. Equivalent HTTPS and SSH locators reuse the cache. The home resolver selects the path under the supplied test home when unconfigured, and the CLI uses the explicitly configured fixture cache in filesystem tests. Filesystem collisions are diagnosed before overwriting paths.
7. Competing writers, overlapping readers and writers, roots sharing a cache, and interrupted publication preserve the intended bindings. A second initialization cannot replace a workspace already initialized by the first.

## Design decisions

- Preserve the distinction between recorded and loaded references. Default restoration to direct references, with explicit batch selection and recursive restoration from the current context.
- Preserve recorded declarations during removal and keep orphan reclamation separate from selected unloading. Reserve bulk removal for the selected root and make recorded deletion explicit through `--forget`.
- Preserve path separators in branch and tag names and give qualified links a distinct final component so they can coexist with directory prefixes.
- Use `--workspace` for exact selection. Require an explicit target or execution at the Git root before implicitly initializing from a fresh Git subtree. Nested loading affects the selected context and writes through its verified owner.
- Distribute one standalone Skill with optional material loaded by task.
