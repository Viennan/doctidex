# Release packages

Doctidex publishes one `@wh3r0/doctidex` archive to the public npm registry and
GitHub Packages. A release version is selected by a maintainer and committed
before publication. GitHub Actions does not increment or rewrite it.

## Release path

The release identity ties together a package version, a `v<version>` Git tag,
and a published GitHub Release. The Release event starts the workflow in
`.github/workflows/release.yml`. The workflow checks the version contract,
runs validation, creates one archive from the tag commit, and sends that archive
to both registries.

The workflow file must already be present on the repository's default branch
when the Release is published. A release tag can target another branch or a
specific pushed commit, but GitHub loads the release-triggered workflow from the
default branch. Merge the workflow into that branch before the first automated
release.

## One-time setup

### GitHub CLI credential

The local release script reads `GH_TOKEN` from its environment. Set it in a
local credential manager or shell environment without adding the value to the
repository, a command transcript, or Actions secrets. The configured classic
PAT uses the `public_repo` scope for this public repository. The script checks
that the token identifies `Viennan`, can see the selected commit in
`wh3r0/doctidex`, and has not already used the release tag.

Actions does not use this PAT. The GitHub Packages job receives the short-lived
workflow `GITHUB_TOKEN`, with `packages: write` for that job only.

### npm Trusted Publishing

The npm package must exist before an npm Trusted Publisher can be associated
with it. Check `@wh3r0/doctidex` while authenticated as the `wh3r0` npm account.
If it is not present, publish one real, intended version manually from the
account. The scoped package is public, so use public access and complete the
account's interactive 2FA challenge. Do not publish a placeholder version.
Automated publication starts with a later, unpublished package version.

After the package exists and the release workflow has its final filename,
configure a GitHub Actions Trusted Publisher on the npm package. Set the owner
to `wh3r0`, repository to `doctidex`, and workflow file to `release.yml`. The
workflow does not use a GitHub Environment. The npm job requests `id-token:
write` and publishes with provenance. No npm token is stored in GitHub Actions.

The first GitHub Packages publish creates the package. Check the resulting
package's visibility and access settings in GitHub and make it public if the
initial package is private. Verify that unauthenticated clients can see the
package before considering setup complete.

## Select and publish a version

Choose a SemVer version before creating the release. Update both root package
version fields without creating a Git tag, review the diff, commit, and push.
The root README is also the npm package page. Update the install channel and
release wording in the README and user guide. If the README links to a release
tag for its guides and license, update those links to the selected version.

```sh
npm version --no-git-tag-version 3.0.0-alpha.1
git diff -- package.json package-lock.json
git add package.json package-lock.json
git commit -m 'chore: prepare release 3.0.0-alpha.1'
git push
```

Run the local preview against the committed package version:

```sh
npm run release -- --version 3.0.0-alpha.1
```

Review the displayed repository, tag, commit, npm distribution tag, and
destinations. To create and publish the GitHub Release, repeat the command with
`--confirm` while the intended `GH_TOKEN` is available:

```sh
npm run release -- --version 3.0.0-alpha.1 --confirm
```

The command requires a clean checkout, an exact match between the requested
version and both package files, the expected `Viennan` GitHub identity, and a
commit already available in the remote repository. It refuses an existing
GitHub Release or a tag pointing to another commit. If a previous attempt left
the exact requested tag without a Release, the script resumes with
`--verify-tag`. It creates `v3.0.0-alpha.1` at the current commit and publishes
the GitHub Release with generated notes. Pre-release versions are marked as
prereleases.

Stable versions use npm's `latest` distribution tag. Pre-releases use their
first SemVer identifier, such as `alpha` or `beta`. This selects an install
channel and does not change the version. The package version remains the
maintainer-selected value.

## Workflow validation and publication

The workflow first runs `npm ci`, type checking, the complete test suite, and
package acceptance on the release tag. It packs the package once, writes a
SHA-256 checksum, and uploads both files as a temporary Actions artifact.
Separate publication jobs verify and use that same archive.

The npm job uses Trusted Publishing through GitHub's OIDC identity and requests
`id-token: write`. It publishes with provenance. The GitHub Packages job uses
`GITHUB_TOKEN` with `packages: write` and publishes to
`https://npm.pkg.github.com`. Both jobs depend on successful validation and
neither has access to the local PAT.

Check the Actions run and both registry entries after publication. If one
registry succeeds and the other fails, inspect the published version and rerun
only the failed job against the original workflow artifact, which is retained
for 30 days. Do not repoint the tag or create a replacement version to repair a
partial release. Registry versions are immutable. If an upload reports that
the version already exists, verify the registry's package content before
retrying or selecting a new version.

## Local verification

Release-command tests use disposable repositories under `.tmp/` and a fake
`gh` executable. They never use the real token or call GitHub. Run the normal
test and package checks before merging the workflow:

```sh
npm run typecheck
npm test
npm run test:alpha
```

These checks validate the local command, release metadata contract, package
contents, and workflow configuration. They do not publish packages or exercise
the GitHub Actions OIDC exchange. The first user-authorized release is the
end-to-end verification of registry access.
