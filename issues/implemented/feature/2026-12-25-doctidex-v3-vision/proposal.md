# Doctidex v3 Vision and Design Goals

This proposal consolidates the user's complete initial vision for Doctidex v3. The product requirements reflect that vision. The assessment and recommended direction are for user review.

## Product vision

Doctidex v3 is a tool for organizing and managing AI agent workspaces. It aims to help agents work more effectively by organizing instructions and making relevant context easier to discover, while making the workspace easier for humans to review.

The initial scope covers two areas.

- **Scaffolding** is the set of workspace instruction documents formed by `AGENTS.md` files and Skills.
- **External references** are knowledge sources brought into the workspace so agents can explore them as part of their working context.

## Scaffolding management

Doctidex v3 builds on the existing `AGENTS.md` and Skills conventions used by AI agents. It adds two complementary practices.

- **Hierarchical `AGENTS.md`** uses directory scopes to organize instructions. Nested guides extend the applicable parent guidance with instructions relevant to their scope.
- **Bounded adaptation** gives agents limited authority to adjust `AGENTS.md` files and managed Skills as they encounter gaps in guidance or adapt to changing user needs.

The scaffolding builder already in use in this repository is an experiment in applying these two practices.

### Workspace scaffolding guidance

Doctidex ships scaffolding guidance with the CLI as part of its installable Skill content. An agent reads it and creates a Skill or group of Skills tailored to the workspace, such as an `xxx-scaffolding-builder` Skill. The initial scope is guidance that the agent can follow on its own, without plugin enforcement.

The distributed guidance is written in English and leaves the language of generated scaffolding to each workspace. Agents can use it in arbitrary workspaces with no knowledge of this repository. The repository's scaffolding builder can serve as a starting point for drafting, and the two can evolve independently. [Doctidex Scaffolding Builder](../../../../.agents/skills/doctidex-scaffolding-builder/SKILL.md)

## External reference management

A designer may cite a product as an example of an architecture or technology, or an agent may need to understand a library whose usage documentation is unclear. Bringing relevant material, such as product documentation, into the workspace gives the agent a directory it can explore with command-line tools. The proposed workflow relies on that familiar environment for more efficient and reliable exploration than browsing links alone.

External reference management covers how references are placed in the workspace, how they are distributed with it, and how they are recreated when the workspace is set up again. The initial scope is external references backed by Git repositories. The workspace itself may or may not be a Git repository.

These references provide knowledge and context for agents. Their relationships can be recursive or cyclic, so a directed acyclic graph cannot be assumed. Facilities such as Git submodules therefore have limitations for this use case.

### Workspace directory standard

The CLI enforces a directory standard for managing external references. A workspace stores its Doctidex references and metadata under `.doctidex/`.

- **`.doctidex/share/`** holds installed external references. A workspace that is itself a Git repository must ignore this directory. Git references live under `.doctidex/share/git/<host>/<owner>/<repository>/<revision>/` so agents can browse and search them with ordinary filesystem tools. The revision can be a branch, tag, or commit hash. For example, `.doctidex/share/git/github.com/Viennan/doctidex/v3.0.0` addresses the `v3.0.0` tag.
- **`.doctidex/status.json`** is the authoritative record of what Doctidex restores after the workspace is distributed. It identifies the contents of `share/` required by the workspace. Temporary references can be installed without being recorded. Record the commit hash used at the time of reference for every recorded branch or tag. A workspace that is itself a Git repository must track this file.

Each Git reference resolves to a specific commit. Commit-hash directories hold Git worktrees backed by the bare repositories in the home cache. Branch and tag paths link to the corresponding commit-hash directory. A branch or tag can change over time, so its commit worktree may need to be created before its link can be established. Resolution and link handling are left to solution design.

### Recursive Git references

A referenced repository can itself be a Doctidex-managed workspace with a compliant `.doctidex/` directory. References can extend through multiple levels. Install all commit-addressed worktrees in the root workspace's `share/` and reuse them throughout the reference hierarchy.

For a nested reference recorded by commit hash, link directly to the corresponding installation in the root workspace. Different workspaces can record different commits for the same repository and branch or tag in their respective `status.json` files. Preserve those distinct bindings while reusing the root worktrees. Symbolic links or another mechanism may provide the bindings.

The compliance criteria for a managed workspace and the implementation of nested bindings are left to solution design. Package managers in the Node.js ecosystem may provide relevant examples to examine at that stage.

### Home cache

The path specified by `DOCTIDEX_HOME` contains the home-level external reference cache. For Git references, `$DOCTIDEX_HOME/share/git/<host>/<owner>/<repository>/` holds the bare repository that stores Git objects and backs the worktrees in individual workspaces. The path identifies the repository and has no revision component.

### Git repository identity

Treat HTTP, HTTPS, and SSH URLs for the same remote repository as one repository identity. For example, Git configuration can rewrite an HTTPS fetch to SSH and Git can report the SSH URL in its output. Doctidex should recognize it as the requested repository even when the URL strings differ.

## CLI

- **Help and Skill installation.** In addition to documenting commands and arguments, `--help` explains how to install the bundled Skill content and explicitly directs agents to read the installed Skill. The provisional interface is an `install` command that accepts a target directory and defaults to `.agents/skills/`.
- **Workspace recognition and initialization.** Recognize whether `.doctidex/` conforms to the format for a managed workspace. Most commands should work without a separate initialization step. The format and which commands initialize a workspace remain design decisions.
- **Recursive reference context.** Recognize when a command is operating in a referenced workspace and apply behavior appropriate to that context. Some operations may behave differently there than at the root workspace.
- **Managed writes and concurrent use.** Route writes to the home cache, `.doctidex/status.json`, `.doctidex/share/`, and related operational state through the CLI. Account for concurrent commands in separate processes, including reads overlapping writes and multiple writes to shared state.

## Bundled Skill content

Provide self-contained guidance for using the CLI in arbitrary workspaces. Explain the workspace model, directory standard, and the meaning of command arguments in that model so an agent can use the tool without reading its source. Cover scaffolding and external reference management in a way that helps an agent adapt workflows to local needs and conventions.

The user's preliminary preference is one bundled Skill. Scaffolding guidance is mainly useful during setup or later maintenance, while operating the CLI requires an understanding of the workspace model. A single entry point can explain both and keep less frequently needed material available on demand.

## Feasibility, impact, and design questions

A local Git check confirmed that one bare repository can back two commit-pinned worktrees in a non-Git workspace. A separate check confirmed that Git can rewrite an HTTPS URL to SSH before accessing a remote. These checks establish the underlying Git capabilities. Workspace recognition, reference binding, restoration, and concurrent access are responsibilities of Doctidex.

- **Restoration and workspace recognition.** A distributed workspace can have valid restoration metadata and no `share/` contents. A compliance check needs to account for an unmaterialized workspace and distinguish it from an invalid one. Implicit initialization also needs a clear boundary when existing Doctidex metadata is incomplete or invalid. Restoration to a recorded commit depends on the object still being obtainable from a remote or cache. A recorded hash alone does not guarantee availability.
- **Recursion and ownership.** Sharing root worktrees saves duplicate checkouts, while each referencing workspace still needs its own recorded view of branch and tag bindings. A single root branch or tag link cannot represent two different pinned commits at the same time. Recursive traversal must terminate on cycles while retaining valid reference relationships. Commands need clear ownership rules for deciding whether an operation affects the root workspace or the referencing workspace.
- **Names and repository identity.** The proposed path makes references easy to find. Design must account for names that occupy the same location, such as a branch and tag with the same name, and distinguish genuinely different repositories while recognizing equivalent URLs. These decisions affect path navigation, restoration, and cache reuse.
- **Concurrent state.** Commands in one workspace can share links and restore metadata. Commands in separate workspaces can share a bare repository in the home cache. The CLI needs to avoid losing concurrent updates and presenting partially applied state as a successful result. Define what readers can observe while changes are in progress and what remains recoverable after interruption.
- **Product and documentation scope.** The work affects the TypeScript CLI, its distribution and help, the workspace directory standard, user and design documentation, and end-to-end tests. The repository-local builder provides drafting experience. The bundled Skill has a separate audience and must omit this repository's specific paths, naming rules, and policies.

## Alternatives considered

- **One bundled Skill or two independently installed Skills.** One Skill gives agents one entry point for the model and CLI and avoids adding a separate installed Skill for occasional scaffolding work. Separate scaffolding and CLI Skills support independent installation and can reduce how much guidance an agent loads for one task. They introduce a second discovery path and make it easier for shared model explanations to diverge.
- **Root-level worktrees or a separate checkout for each referencing workspace.** Separate checkouts give each workspace its own files and simplify local branch and tag bindings. They duplicate checkout contents and still require a policy for cyclic graph traversal. Root-level worktrees preserve the original goal of sharing installed references across recursive scopes, with the added requirement of preserving each workspace's binding.

## Expected outcomes

- An agent in a fresh workspace can use `--help` to install and find the bundled Skill, understand the workspace model, and create workspace-specific scaffolding guidance.
- A workspace distributed with its restore metadata can recover recorded references when the Git objects are available, even if a recorded branch or tag has since moved. Temporary references can stay local. Git workspaces track `status.json` and ignore `share/`. The same restore model works in non-Git workspaces.
- Recursive references can reuse root worktrees, retain distinct bindings for the same branch or tag, and terminate when the reference graph contains a cycle.
- Equivalent HTTP(S) and SSH URLs reuse the same repository identity and bare cache. Concurrent CLI operations preserve a coherent view of the workspace and cache.

## Direction for confirmation

Proceed to solution design with a workspace directory standard backed by a TypeScript CLI, commit-pinned Git references shared at the root, and one bundled English Skill covering the workspace model, CLI use, and workspace-specific scaffolding. Keep the exact command interface, compliance criteria, recursive binding mechanism, and coordination model open for solution design.

The user confirmed this direction and authorized detailed solution design. [Solution design](design.md)
