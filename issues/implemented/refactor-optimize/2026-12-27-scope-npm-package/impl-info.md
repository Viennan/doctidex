# Implementation record

The package metadata, lockfile, and installation docs use
`@wh3r0/doctidex`. The CLI entry point is `doctidex`.

The user approved the change for closure on 2026-12-27. The user installation
guide and contributor build guide reflect the final package name.

`npm run typecheck` and `npm run test:alpha` passed. The alpha workflow
verified the scoped archive metadata and install path, then used the
installed command to install its Skill and restore a distributed manifest.
