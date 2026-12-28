# Implementation record

The user approved the documentation changes for closure on 2026-12-27.
The scaffolding design reference, bundled workflow, and builder template
reflect the approved guidance.

The [scaffolding model](../../../../docs/design/scaffolding.md) now defines the
guide hierarchy, instruction placement, Skill triggers, authoritative
references, managed names, and bounded adaptation. The
[builder template](../../../../src/bundled-skill/scaffolding-builder-template.md)
adapts the repository builder's maintenance workflow for a consumer
workspace. The [bundled workflow](../../../../src/bundled-skill/scaffolding.md)
explains how to resolve links from local guidance to the installed bundle,
including its workspace, CLI, and reference documentation.

`npm run test:alpha` passed. It built and installed the npm package and checked
bundled guides, links, and anchors in a consumer workspace. The changed
Markdown also passed relative link, anchor, and whitespace checks. This
change is limited to documentation and the bundled Skill content.
