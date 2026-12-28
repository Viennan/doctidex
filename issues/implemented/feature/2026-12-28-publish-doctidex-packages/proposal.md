# Publish Doctidex packages from GitHub Actions

## Request

Publish Doctidex to the public npm registry and to the GitHub Packages npm
registry through GitHub Actions. A maintainer chooses the exact version for
each release. The workflow does not derive or increment it. A local script in
the repository uses `gh` and a supplied `GH_TOKEN` to create the versioned
GitHub Release without an interactive login. The maintainer can run it directly
or explicitly authorize the agent to run it for a specific release. The
GitHub repository and the npm package are public.

## Feasibility and impact

The current npm package is `@wh3r0/doctidex`, the executable is `doctidex`, and
the repository has moved to `wh3r0/doctidex`. The `wh3r0` organization is owned
by the user's `Viennan` GitHub account. The new remote reported `main` as its
default branch when the URL was changed. V3 development is on `codex/v3`, which
currently has no GitHub Actions workflow. The
[build and packaging guide](../../../../docs/dev/README.md#build-and-package)
and [package acceptance](../../../../docs/dev/testing.md#package-acceptance)
already cover the CLI and its bundled Skill. A release must package and verify
the same content from one source commit to both registries. Both can use the
package identity `@wh3r0/doctidex` because the repository is now under the
GitHub organization that matches the npm scope. GitHub Packages publication
still depends on repository Actions permissions and package access settings.
[GitHub npm registry](https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-npm-registry)

For npm, prefer Trusted Publishing with OIDC on a GitHub-hosted runner. An
administrator of `@wh3r0/doctidex` binds the GitHub organization, repository,
and exact workflow filename. If the binding specifies a GitHub Environment,
the publish job must use that environment. The npm CLI's `npm trust` reference
requires an existing package. An unauthenticated lookup returned `E404`, so
confirm ownership and availability while signed in to npm as `wh3r0`. If the
package is new, publish a real intended version with interactive npm
authentication, explicit public access, and the intended dist-tag. Bind the
trusted publisher after that first publish and once the workflow filename and
environment are settled. Use an unpublished version to verify automated npm
publication.
[npm Trusted Publishing](https://docs.npmjs.com/trusted-publishers/) · [npm trust](https://docs.npmjs.com/cli/v11/commands/npm-trust)

The local script receives the user's classic PAT through `GH_TOKEN`. The
repository and npm package are public, so the intended minimum classic scope is
`public_repo`. The PAT stays on the user's machine and is never configured as a
repository Actions secret. The workflow uses its own short-lived
`GITHUB_TOKEN` for GitHub Packages and OIDC for npm.
[gh release create](https://cli.github.com/manual/gh_release_create)

The GitHub Release triggers the workflow. The workflow checks that the tag
version matches `package.json`, then publishes to both registries. Checkout
uses `contents: read`. GitHub Packages publishing uses the workflow's
`GITHUB_TOKEN` with `packages: write`. The npm job uses OIDC with
`id-token: write`. The two registry writes can succeed independently, so a
recovery path must complete a partial release from the same tag, source commit,
and package content. GitHub Packages has its own package visibility and access
settings.

## Confirmed direction

Use `@wh3r0/doctidex` on both registries and keep the executable and bundled
Skill named `doctidex`. The user selected a local script with a versioned
GitHub Release created by `gh` as the trigger. The release workflow reads the
tag, verifies the package version, and publishes the selected version without
incrementing it. The script and workflow can be prepared and checked before
the one-time npm bootstrap. The user confirmed public visibility for the
repository and packages, configured `GH_TOKEN`, and explicitly directed the
issue into design and implementation.

## Acceptance

- A maintainer selects the exact release version and intended npm distribution
  tag. The published package metadata uses that version at both destinations.
- The local script starts the release without an interactive GitHub login and
  uses a repository-scoped token supplied at execution time.
- Release checks cover the CLI and installed Skill before publication.
- Routine publishing uses `GITHUB_TOKEN` for GitHub Packages and npm OIDC
  Trusted Publishing, with least-privilege workflow permissions.
- Each registry's result can be verified, and a partial release can be
  completed without overwriting an existing version or substituting content.
