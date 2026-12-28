# Release automation design

## Decision and scope

Publish the same public npm package, `@wh3r0/doctidex`, to npmjs and GitHub
Packages. Use one source commit and one npm archive for both destinations. The
maintainer selects the exact package version by changing the version fields in
`package.json` and `package-lock.json` in a reviewed commit. Automation never
increments or edits the version.

The local release command creates a versioned GitHub Release with `gh`. The
published Release is the only normal publication trigger. GitHub Actions checks
the tag against the committed package metadata, tests and packs that source,
then publishes the archive to both registries. This preserves one release
identity across the Git tag, GitHub Release, npm version, and GitHub Packages
version.

The user has authorized implementation of the local release script, workflow,
tests, and contributor documentation. That authorization does not authorize
creating a real tag or Release, configuring account settings, or publishing a
package. Those actions remain gated by an explicit per-release user instruction.

## Release identity

A release version is the SemVer value in `package.json` and the root lockfile
package entry. The Git tag is `v` followed by that exact version. Examples are
`v3.0.0` and `v3.0.0-alpha.1`. A release command with a different requested
version is rejected. The release workflow independently checks the tag and both
manifest versions before tests or publication.

The user or contributor updates the manifest version on the release commit,
using the repository's normal version-editing command, reviews and commits the
changes, and pushes that commit. The release script does not create a version
commit. It targets the current committed `HEAD`, verifies that GitHub knows the
commit, and rejects dirty state so the published source and package metadata
cannot diverge.

For npm distribution tags, stable versions use `latest`. A pre-release uses
the first SemVer pre-release identifier, such as `alpha`, `beta`, or `rc`.
GitHub Releases for pre-release versions are marked as pre-releases. This rule
does not determine or change the version number.

## Local release command

The repository-local command is a no-write preview unless the maintainer passes
an explicit confirmation flag. Its preview reports the repository, version,
tag, target commit, npm distribution tag, and public destinations. It never
prints the value of `GH_TOKEN`.

Before making a GitHub API change, the command verifies all of the following:

1. It is running from the checkout for `wh3r0/doctidex`, with `origin` pointing
   to the expected repository and no staged, unstaged, or untracked changes.
2. The requested version is valid SemVer and equals both committed package
   version fields. The release tag can be formed without path or ref ambiguity.
3. `GH_TOKEN` is available and `gh api user` identifies the expected
   maintainer, `Viennan`.
4. The selected commit exists in the `wh3r0/doctidex` repository. No GitHub
   Release already uses the requested tag. If the tag already exists, it must
   point directly to the selected commit so the command can resume a failed
   Release creation safely.

After the checks pass, `gh release create` creates the tag at the selected
commit and publishes the Release with generated notes. If an earlier attempt
created the exact tag but did not create a Release, the command uses
`--verify-tag` to finish from that tag. It refuses a tag at any other commit
and refuses to reuse an existing Release. It does not force-update a tag,
replace an existing package version, or attempt to publish packages locally.
A failed API operation is reported with the GitHub CLI's diagnostic.

Using `GH_TOKEN` gives the local command a non-interactive credential. The
token is not copied into Git configuration, a workflow secret, an artifact, or
the child process output. The workflow uses separate, short-lived credentials
for registry publication.

## GitHub Actions release workflow

Place the workflow at `.github/workflows/release.yml`. It runs for a published
GitHub Release. GitHub requires the workflow file to exist on the repository's
default branch for the release event to start the workflow, so this file must
be merged into the current default branch before the first release. The event's
tag identifies the release commit checked out by the jobs.

The workflow has three jobs:

1. **Verify and pack** checks out the Release tag, installs locked dependencies
   with Node.js 24, checks the tag/package version contract, runs typecheck,
   unit/workspace tests, and package alpha acceptance. It creates one npm
   archive and a SHA-256 checksum, then uploads both as a short-retention
   workflow artifact.
2. **Publish to npm** downloads and verifies that archive, then publishes it
   with provenance using npm Trusted Publishing. Its permissions include
   `contents: read` and `id-token: write`. It has no npm token secret.
3. **Publish to GitHub Packages** downloads and verifies the same archive,
   then publishes it to `https://npm.pkg.github.com` using the workflow's
   `GITHUB_TOKEN` and `packages: write`.

Registry publication jobs depend on the verification job, so tests complete
before either registry is changed. Each job has only the token permissions it
needs. A registry failure does not undo a successful publication to the other
registry. For a partial failure, inspect both registries and rerun only the
failed publication job against the original artifact. Do not create a second
version or move the original tag to recover.

The npm Trusted Publisher is configured for `wh3r0/doctidex` and the exact
`.github/workflows/release.yml` filename, without a GitHub Environment. This
workflow name is therefore part of the npm OIDC identity. The npm package must
exist before a trusted publisher can be configured. If it is new, publish the
first intended, public version manually from the `wh3r0` npm account after the
workflow file and version are reviewed. Do not publish a placeholder. Bind
OIDC after that first version and before using Actions for the next version.

GitHub Packages uses the `@wh3r0` scope and the same package name as npmjs.
The package's repository metadata points to `https://github.com/wh3r0/doctidex`.
The initial package visibility is checked in GitHub's package settings and
changed to public if GitHub creates it as private. Public access is verified
after first publication. The workflow does not hold credentials that can
change account or package access policy.

## Boundaries and terminology

| Term | Meaning |
| --- | --- |
| Release version | The exact SemVer value committed in the package manifest and lockfile. |
| Release tag | The immutable `v<version>` Git tag that points at the reviewed release commit. |
| GitHub Release | The published GitHub record associated with a release tag. Publishing this record triggers the Actions workflow. |
| npm distribution tag | A movable npm alias. Stable versions use `latest`; pre-releases use their first SemVer pre-release identifier. |
| Release archive | The single `.tgz` built from the tag commit, checksummed, and uploaded to both registries. |
| Partial release | One registry accepted the release archive while the other did not. Recovery reuses the original archive and tag. |

Registry versions are immutable. A version mismatch, tag mismatch, or archive
checksum failure aborts before publication. The same release tag must never be
repointed to repair a publication.

## Implementation and verification surfaces

Implement the command under `scripts/`, expose it through `package.json`, and
test its user-facing entry point using isolated Git fixtures and a fake `gh`
executable. Tests cover preview, confirmation gating, version mismatch, dirty
checkout, wrong identity, unavailable commit, duplicate tag, and successful
release request construction. Tests must not use the real `GH_TOKEN`, contact
GitHub, or publish a package.

The workflow builds and tests from the release tag, checks each registry target
and the transferred archive, and grants registry credentials only to the
corresponding publishing job. Static workflow checks and local package tests
can run in this repository. A real GitHub Actions execution and both-registry
publication remain unverified until a user-authorized release.

Document maintainer preparation, version selection, command invocation,
workflow/OIDC setup, partial-failure recovery, and the default-branch workflow
requirement in `docs/dev/`. Keep user installation instructions accurate for
the versions actually published.
