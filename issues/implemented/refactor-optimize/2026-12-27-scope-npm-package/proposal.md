# Scope the Doctidex npm package

The user requested the package name `@wh3r0/doctidex` to place Doctidex under
the `wh3r0` npm scope. The package manifest, lockfile, and installation
documentation should agree on that name.

The npm package name identifies the distribution. The existing `bin`
mapping continues to expose the `doctidex` command and the installed Skill
continues to use the name `doctidex`.

Acceptance uses the local npm archive. Its metadata must report the scoped
name, npm must install it under that scope, and the installed command must
run the existing package acceptance workflow.
