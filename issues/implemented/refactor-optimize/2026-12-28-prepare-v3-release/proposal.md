# Prepare the Doctidex v3 release

## Request

Prepare the v3 release on a new branch. Add an MIT license, improve the root
README using established open source projects as a reference, and make README
synchronization part of the repository's documentation maintenance workflow.
Submit the changes for review before trying an automated release. An alpha
release may validate the workflow before the stable `v3.0.0` release.

## Feasibility and impact

The [release automation](../../../implemented/feature/2026-12-28-publish-doctidex-packages/design.md)
is on the default branch. The maintainer reports that the first npm alpha
exists and that npm Trusted Publishing is configured. A new alpha version can
exercise both registries without selecting it as npm's `latest` version.

npm distributes the root README and license with the archive. The README
serves both the source repository and the package listing, so guide links must
work from the listing. Keep detailed behavior in the user and design guides.
Use the existing package acceptance test to check the packaged files.

## Direction

Implement and verify the requested preparation for review. After approval,
select a fresh alpha version and use the existing workflow to verify both
registries before publishing the stable version.
