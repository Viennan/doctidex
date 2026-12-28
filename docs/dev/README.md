# Developing Doctidex

The project uses TypeScript on Node.js 24 or newer and requires Git on PATH.
Use the repository's lockfile to install compiler and type dependencies with
`npm ci`. Tests and development scripts share the root `node_modules/`.
The installed CLI has no runtime npm dependencies.

## Run from source

```sh
npm ci
node src/cli.ts --help
npm run typecheck
```

Node runs the erasable TypeScript sources directly. The compiler checks
them with the project's `tsconfig.json`. If you run a command that writes
state for verification, use the isolated workspace described in the
[testing guide](testing.md).

## Navigate the implementation

The [Design Reference](../design/README.md) describes the domain and its
invariants. To trace how they apply to a change, start at context selection
in [workspace.ts](../../src/workspace.ts), or check manifest and locator
validation in [model.ts](../../src/model.ts). The CLI routes commands to
[reference operations](../../src/references.ts). The
[graph routines](../../src/graph.ts) project revision paths and compute
reachability. The [publication code](../../src/transaction.ts) coordinates
the local change with the [Git adapter](../../src/git.ts).

Maintain the [CLI Reference](../user/cli.md) with the public command behavior.
Describe architecture and its consistency boundaries in the
[Design Reference](../design/README.md). Keep design decisions under
discussion and implementation history in the owning issue.
[Documentation authoring and review](../../.agents/skills/doctidex-doc-maintenance/SKILL.md)

## Build and package

`npm run build` emits ESM into `dist/`. `npm pack` runs this build through
the `@wh3r0/doctidex` package's `prepack` script. The packaged CLI runs
`dist/cli.mjs`. The build materializes both `docs/user/` and `docs/design/`
inside `dist/bundled-skill/docs/`. Edit the canonical guides in `docs/`.
Edit task routing and the local builder template under
[src/bundled-skill/](../../src/bundled-skill/). Keep links in the installed
bundle relative to its own files. Source mappings and contributor workflows
live in the development docs.

When moving a guide or renaming a heading, update links from both the Skill
and the other guides. The installed Skill should let a reader start from a
task, then consult its packaged command or design reference for exact
behavior.

Use the [alpha acceptance workflow](testing.md#package-acceptance) to verify
the package and Skill together. It builds and installs in a disposable
workspace with isolated Git, npm, and Doctidex state.

## Publish a release

The release process uses a locally confirmed `gh` command and a release-tagged
GitHub Actions workflow. See [Release packages](releasing.md) for version
selection, token handling, npm OIDC setup, and partial-release recovery.
