# Test and acceptance workflows

Run the checks from the repository root with project dependencies installed.

```sh
npm run typecheck
npm test
npm run test:alpha
```

The unit suite exercises pure behavior such as identity normalization and
graph reachability. Workspace tests run the CLI against disposable Git
repositories and check user-visible outcomes such as selected contexts,
saved pins, worktree paths, and retained local edits. Use the shared
[TypeScript fixture](../../src/tests/fixture.ts) for stateful cases. Keep
fixtures local so tests can run without public remotes. Release-command tests
use isolated repositories and a fake GitHub CLI to verify preflight and
confirmation behavior without contacting GitHub or using a real token.

## Isolation

Tests with side effects get dedicated directories under the ignored
`.tmp/` tree. Put their workspaces, repositories, caches, logs, and other
writable state there. The fixture passes an explicit `DOCTIDEX_HOME` along
with isolated home, runtime, temporary, and Git configuration paths.
Exercise default path resolution as a write-free test. Use a separate
fixture for concurrent tests unless the case calls for shared state.
[Repository test rules](../../.agents/skills/doctidex-code-development/SKILL.md#test-environment-isolation)

## Package acceptance

`npm run test:alpha` builds and packs a local npm archive, installs it in a
fixture, and runs the installed entry point. The workflow checks that
the Skill and its linked documentation can be used outside the source
checkout. It compares both packaged documentation trees with their canonical
sources and checks that links and heading anchors resolve inside the installed
bundle. It also records a Git reference, clones the manifest into a fresh
workspace, and restores the saved pin through a cold cache after the remote
branch moves.

Use this test when packaging, bundled documentation, or command workflows
change. For manual acceptance, use a new directory inside the repository's
`.tmp/` tree and set fixture-local environment paths before invoking
npm, Git, or Doctidex. The package installation target for acceptance stays
inside that directory.
