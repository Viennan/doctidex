# Documentation Guidance

Use [doctidex-doc-maintenance](../.agents/skills/doctidex-doc-maintenance/SKILL.md) when adding, moving, reviewing, or synchronizing any document under `docs/`. Use [doctidex-domain-language](../.agents/skills/doctidex-domain-language/SKILL.md) when a document introduces or changes a domain concept. Keep user documentation in `docs/user/`, current design documentation in `docs/design/`, and development guidance in `docs/dev/`.

The build includes `docs/user/` and `docs/design/` in the installed Skill. When moving a page or renaming a heading in either tree, check inbound links from the [Skill source](../src/bundled-skill/) as well as links between the guides.
