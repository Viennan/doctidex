# Release preparation design

The root README is the entry point on GitHub and npm. Lead with the workspace
problem Doctidex solves, then provide installation, a short example, and links
to the canonical guides. Cover scaffolding and Git references together.
Keep the npm version and license badges linked to their public sources. Use
the existing npm alpha channel in the installation example. Switch the
example to the stable channel in the reviewed stable release commit. Link to
the hosted guides so navigation works from the package listing.

Use the MIT text in the root `LICENSE` and the SPDX identifier `MIT` in the
package manifest. npm includes the root README and license in the archive.
Extend package acceptance to verify the installed copies and license metadata.

The documentation maintenance Skill owns the README review. Changes to
installation, prerequisites, release channels, or public workflows must
trigger a README review alongside updates to the relevant canonical guides.
Keep the root agent guide as the entry point to this workflow.

The maintainer requested implementation on a new branch and review before any
publication. After review, use an unused alpha version to verify both registry
jobs through the existing release workflow. The stable release uses
`3.0.0` once the alpha outcome has been verified.
