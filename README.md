# Doctidex

[![npm version](https://img.shields.io/npm/v/%40wh3r0%2Fdoctidex)](https://www.npmjs.com/package/@wh3r0/doctidex)
[![MIT License](https://img.shields.io/badge/license-MIT-green.svg)](https://github.com/wh3r0/doctidex/blob/v3.0.0/LICENSE)

Doctidex organizes AI agent workspaces so agents can find the instructions and
external material they need for a task. It works in Git repositories and ordinary
directories.

- **Workspace scaffolding.** Install a Skill that guides agents in organizing
  scoped `AGENTS.md` files and reusable Skills. It includes a template agents
  can adapt to maintain the workspace's own instructions.
- **External Git references.** Load repository sources and documentation on
  demand. Record the exact commits a workspace relies on so teammates and
  agents can restore them later, even after a branch or tag moves.

## Install

Doctidex v3 requires Node.js 24 or newer and Git on your PATH.

```sh
npm install --global @wh3r0/doctidex
doctidex --version
```

## Quick start

In the directory where your agent works, install the Doctidex Skill and check
the selected workspace.

```sh
doctidex install
doctidex status
```

Ask your agent to read `.agents/skills/doctidex/SKILL.md`. It can use that guide
to organize workspace instructions or load the references it needs.

To browse a Git repository as a temporary reference, add it and open the
worktree path in the result.

```sh
doctidex reference add https://github.com/jqlang/jq.git tag:jq-1.7.1
```

Add `--record` when a reference should travel with the workspace. Doctidex
saves its commit in `.doctidex/status.json` so others can load it with
`doctidex restore`.

## Documentation

- [User guide](https://github.com/wh3r0/doctidex/blob/v3.0.0/docs/user/README.md)
- [CLI reference](https://github.com/wh3r0/doctidex/blob/v3.0.0/docs/user/cli.md)
- [Workspace and scaffolding design](https://github.com/wh3r0/doctidex/blob/v3.0.0/docs/design/README.md)
- [Development and testing](https://github.com/wh3r0/doctidex/blob/v3.0.0/docs/dev/README.md)

## License

Doctidex is available under the [MIT License](https://github.com/wh3r0/doctidex/blob/v3.0.0/LICENSE).
