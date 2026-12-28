# Implementation record

Work is on the new local branch `codex/v3-release-prep`, based on the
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

No commit, push, tag, GitHub Release, or registry publication was performed.
The README uses the npm alpha channel because the currently published package
is the alpha used for pre-release validation. The user approved this work for
review and authorized an alpha workflow run before the stable `3.0.0` release.
