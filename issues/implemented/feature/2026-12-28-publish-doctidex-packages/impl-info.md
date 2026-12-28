# Implementation record

The user directed the issue into processing and authorized the release script,
workflow, tests, and contributor documentation. The user has not authorized a
real tag, GitHub Release, account configuration, npm publish, or GitHub Packages
publish.

Implementation adds `npm run release`. It previews without contacting GitHub
unless `--confirm` is provided. A confirmed run checks the expected repository,
clean working tree, manifest and lockfile version, explicit `GH_TOKEN`
identity, pushed commit, and unused tag before calling `gh release create`.
Release metadata validation is shared with the workflow's tag checker. Release
tests use isolated temporary Git repositories and a fake `gh` executable, so
they do not receive the user's real token or access GitHub.

The GitHub Actions workflow validates the release tag, runs checks and package
acceptance, then creates one archive plus a checksum. Separate npm OIDC and
GitHub Packages jobs verify and publish that archive. The workflow has not yet
run on GitHub. The npm package's Trusted Publisher binding and GitHub package
visibility have not been verified against the user's account settings.

Contributor guidance is in `docs/dev/releasing.md`, linked from the
development index. It records that the workflow must be present on the default
branch, npm needs one real first version before OIDC binding, and partial
publication recovery reuses the same release archive.

`actionlint .github/workflows/release.yml` initially identified two ShellCheck
issues in the archive step. The shell invocation was adjusted, and the
workflow then passed `actionlint` with no diagnostics.

Final local checks passed: `npm run typecheck`, `npm test` (28 tests),
`npm run test:alpha`, `actionlint .github/workflows/release.yml`, YAML parsing,
package/lockfile consistency, Markdown links, and `git diff --check`. Building
a local npm archive also passed with an isolated cache under `.tmp/`. The host's
default npm cache is not writable, so the isolated cache was used for that
additional check.

The issue is approved for `implemented` status. Remote workflow execution,
Trusted Publisher account binding, and real registry publication are not
required for this issue's local implementation and remain future release
setup and verification.
