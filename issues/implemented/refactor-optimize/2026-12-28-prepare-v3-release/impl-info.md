# Implementation record

Work was performed on the branch `codex/v3-release-prep`, based on the
current `main`. The user requested review before a release attempt.

Added a root MIT License and `license: MIT` package metadata. Reworked the
root README into product overview, public npm alpha install, quick start,
capabilities, and documentation navigation. Updated user installation docs and
release preparation guidance to match the alpha channel.

The documentation maintenance Skill now owns the root README and describes
when it must be reviewed. Root `AGENTS.md` routes README changes to that Skill.
Removed its stale v2-reference project and directory-map references because
that directory is no longer present on `main`.

Package acceptance now checks the installed README, LICENSE, and SPDX license
metadata. The README's install example and hosted guide paths were reviewed
against the current package and source tree. `npm run typecheck`, `npm test` (28 tests),
`npm run test:alpha`, `actionlint .github/workflows/release.yml`, and
`git diff --check` passed.

The user approved the MIT, README, and maintenance changes before publication.
They were committed and pushed on `codex/v3-release-prep`.

[The alpha workflow run](https://github.com/wh3r0/doctidex/actions/runs/52281090483)
verified, packed, and published `3.0.0-alpha.1` to npm and GitHub Packages. npm
metadata confirmed the `alpha` tag and the MIT license. The stable release
preparation uses the stable install command and targets the release tag in the
README's hosted documentation and license links.

The stable `v3.0.0` release at commit `2b62ee3` also passed all three Actions
jobs and published `@wh3r0/doctidex@3.0.0`. The public npm registry reports
`latest: 3.0.0` and `alpha: 3.0.0-alpha.1`. The maintainer also confirmed
the release on the npm package page. The GitHub Packages job reported a
successful publish. Package visibility remains unverified because the
registry requires authentication for the metadata request.

The user approved the issue for `implemented` status on 2026-12-28.
