import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdirSync, readFileSync, realpathSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { fixture } from './fixture.ts';

const packageVersion = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')).version as string;

// Verify pinned restore after a branch move and that temporary removal preserves recorded references.
test('records pins, unloads them, and restores a selected batch on demand', (t) => {
  const { workspace, cli, install, remote } = fixture(t);
  const a = remote('guide');
  const b = remote('other');
  assert.equal(cli(['status']).json().state, 'unmanaged');
  install();
  assert.equal(cli(['reference', 'add', a.url, 'branch:main', '--record']).status, 0);
  assert.equal(cli(['reference', 'add', b.url, 'branch:main']).status, 0);
  const manifest = join(workspace, '.doctidex', 'status.json');
  const saved = readFileSync(manifest, 'utf8');
  a.commit('new contents');
  assert.equal(cli(['reference', 'remove', '--all-temporary']).status, 0);
  assert.equal(cli(['reference', 'list']).json().references.length, 1);
  assert.equal(cli(['reference', 'remove', '--all']).status, 0);
  assert.equal(cli(['reference', 'list']).json().references[0].availability, 'unloaded');
  assert.equal(cli(['restore', '--ref', a.url, 'branch:main']).status, 0);
  const ref = cli(['reference', 'list']).json().references[0];
  assert.equal(ref.commit, a.pin);
  assert.equal(readFileSync(join(ref.path, 'guide.md'), 'utf8'), 'guide');
  assert.equal(readFileSync(manifest, 'utf8'), saved);
});

// An implicit add in a fresh Git subtree cannot initialize a parent or the subtree.
test('selects Git roots safely and supports exact workspace selection', (t) => {
  const { workspace, cli, install, remote, git } = fixture(t);
  const guide = remote('guide');
  git(workspace, 'init', '-q');
  const child = join(workspace, 'child');
  mkdirSync(child);
  assert.notEqual(cli(['reference', 'add', guide.url, 'branch:main'], child).status, 0);
  assert.equal(existsSync(join(workspace, '.doctidex')), false);
  assert.equal(existsSync(join(child, '.doctidex')), false);
  install();
  const add = cli(['reference', 'add', guide.url, 'branch:main', '--record'], child);
  assert.equal(add.status, 0, add.stderr);
  assert.equal(cli(['status'], child).json().root, workspace);
  assert.equal(git(workspace, 'check-ignore', '.doctidex/share/test'), '.doctidex/share/test');
});

// A nested restore uses the declaring commit's pins while storing worktrees at the owning root.
test('loads pinned outgoing references from a selected installation', (t) => {
  const { workspace, cli, install, remote } = fixture(t);
  const guide = remote('guide');
  const a = remote('a');
  install();
  mkdirSync(join(a.path, '.doctidex'));
  writeFileSync(join(a.path, '.doctidex', 'status.json'), JSON.stringify({
    formatVersion: 1,
    references: [{ url: guide.url, selector: { kind: 'branch', value: 'main' }, commit: guide.pin }]
  }));
  a.commit('with declaration');
  assert.equal(cli(['reference', 'add', a.url, 'branch:main', '--record']).status, 0);
  const path = cli(['reference', 'list']).json().references[0].path;
  assert.equal(cli(['reference', 'list'], path).json().references[0].availability, 'unloaded');
  const restored = cli(['restore', '--all'], path);
  assert.equal(restored.status, 0, restored.stderr);
  const nested = cli(['reference', 'list'], path).json();
  assert.equal(nested.root, workspace);
  assert.equal(realpathSync(nested.references[0].path),
    join(workspace, '.doctidex/share/git/example.test/team/guide', guide.pin));
});

// Simultaneous first writes must retain both manifest entries.
test('serializes concurrent first writes', async (t) => {
  const { cli, install, concurrent, remote } = fixture(t);
  const a = remote('a'), b = remote('b');
  install();
  const results = await Promise.all([a, b].map((r) => concurrent(
    ['reference', 'add', r.url, 'branch:main', '--record'])));
  for (const result of results) assert.equal(result.status, 0, result.stderr);
  assert.equal(cli(['reference', 'list']).json().references.length, 2);
});

// An unloaded pin beyond the selected batch is harmless, and a failed batch leaves prior bindings intact.
test('limits restore to the selected scope and repairs a manually deleted link', (t) => {
  const { workspace, cli, install, remote } = fixture(t);
  const guide = remote('guide');
  const other = remote('other');
  install();
  const missing = '1234567890123456789012345678901234567890';
  writeFileSync(join(workspace, '.doctidex/status.json'), JSON.stringify({ formatVersion: 1,
    skill: { path: '.agents/skills/doctidex' }, references: [
    { url: guide.url, selector: { kind: 'branch', value: 'main' }, commit: guide.pin },
    { url: other.url, selector: { kind: 'commit', value: missing }, commit: missing }
  ] }));
  const select = ['restore', '--ref', guide.url, 'branch:main'];
  assert.equal(cli(select).status, 0);
  const path = cli(['reference', 'list']).json().references[0].path;
  assert.notEqual(cli(['restore', '--direct']).status, 0);
  assert.equal(realpathSync(path).endsWith(guide.pin), true);
  unlinkSync(path);
  assert.equal(cli(['reference', 'list']).json().references[0].availability, 'unloaded');
  const restored = cli(select);
  assert.equal(restored.status, 0, restored.stderr);
  assert.equal(cli(['reference', 'list']).json().references[0].availability, 'loaded');
  rmSync(realpathSync(path), { recursive: true });
  assert.equal(cli(['reference', 'list']).json().references[0].availability, 'unloaded');
  const repaired = cli(select);
  assert.equal(repaired.status, 0, repaired.stderr);
  assert.equal(realpathSync(path).endsWith(guide.pin), true);
});

// Bulk temporary removal keeps shared checkouts and automatic cleanup protects edited content.
test('reclaims only clean orphan worktrees', (t) => {
  const { workspace, cli, install, remote, git } = fixture(t);
  const guide = remote('guide');
  const other = remote('other');
  install();
  git(guide.path, 'tag', 'main');
  assert.equal(cli(['reference', 'add', guide.url, 'branch:main', '--record']).status, 0);
  assert.equal(cli(['reference', 'add', guide.url, 'tag:main']).status, 0);
  assert.equal(cli(['reference', 'add', other.url, 'branch:main']).status, 0);
  const orphan = join(workspace, '.doctidex/share/git/example.test/team/other', other.pin);
  const shared = join(workspace, '.doctidex/share/git/example.test/team/guide', guide.pin);
  assert.equal(cli(['reference', 'remove', '--all-temporary']).status, 0);
  assert.equal(existsSync(orphan), true);
  writeFileSync(join(orphan, 'local.txt'), 'keep me');
  assert.notEqual(cli(['reference', 'remove', '--auto']).status, 0);
  assert.equal(readFileSync(join(orphan, 'local.txt'), 'utf8'), 'keep me');
  unlinkSync(join(orphan, 'local.txt'));
  const result = cli(['reference', 'remove', '--auto']);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(existsSync(orphan), false);
  assert.equal(existsSync(shared), true);
  assert.equal(cli(['reference', 'list']).json().references[0].availability, 'loaded');
});

// Branch and tag aliases project folders and do not follow a same-name alias into a checkout.
test('keeps branch and tag paths distinct while preserving revision folders', (t) => {
  const { cli, install, remote, git } = fixture(t);
  const guide = remote('guide');
  install();
  git(guide.path, 'branch', 'release/v3');
  git(guide.path, 'tag', 'release/v3');
  assert.equal(cli(['reference', 'add', guide.url, 'branch:release/v3']).status, 0);
  assert.equal(cli(['reference', 'add', guide.url, 'tag:release/v3']).status, 0);
  const [branch, tag] = cli(['reference', 'list']).json().references;
  assert.match(branch.path, /branch~release\/v3~$/);
  assert.match(tag.path, /tag~release\/v3~$/);
  assert.equal(realpathSync(branch.path), realpathSync(tag.path));
  assert.equal(existsSync(join(branch.path, '../../release/v3')), false);
});

// A conflict at a generated path should be diagnosed without overwriting a checkout or metadata.
test('rejects unowned paths and failed initialization safely', (t) => {
  const { workspace, cli, remote, env } = fixture(t);
  const guide = remote('guide');
  const absent = cli(['reference', 'add', guide.url, 'tag:missing', '--record']);
  assert.notEqual(absent.status, 0);
  assert.equal(existsSync(join(workspace, '.doctidex')), false);
  symlinkSync(env.HOME, join(workspace, '.doctidex'));
  assert.notEqual(cli(['reference', 'add', guide.url, 'branch:main'], workspace).status, 0);
  assert.equal(existsSync(join(env.HOME, 'status.json')), false);
});

// A failure after publication starts leaves a recovery record for the next writer.
test('resumes a published removal after a Git subprocess failure', (t) => {
  const { directory, env, workspace, cli, install, remote } = fixture(t);
  const guide = remote('guide');
  install();
  assert.equal(cli(['reference', 'add', guide.url, 'branch:main', '--record']).status, 0);
  const testBin = join(directory, 'bin');
  mkdirSync(testBin);
  writeFileSync(join(testBin, 'git'), [
    '#!/bin/sh',
    'case "$*" in *"worktree remove"*) exit 56;; esac',
    'PATH="$FIXTURE_ORIGINAL_PATH" exec git "$@"',
    ''
  ].join('\n'), { mode: 0o755 });
  const failure = cli(['reference', 'remove', '--all'], workspace, undefined,
    { PATH: testBin + ':' + env.PATH, FIXTURE_ORIGINAL_PATH: env.PATH });
  assert.notEqual(failure.status, 0);
  assert.equal(cli(['status']).json().state, 'recovery-needed');
  const recovery = cli(['reference', 'remove', '--auto']);
  assert.equal(recovery.status, 0, recovery.stderr);
  assert.equal(cli(['reference', 'list']).json().references[0].availability, 'unloaded');
  assert.equal(existsSync(join(workspace, '.doctidex/local/operation.json')), false);
});

// Git's HTTP-to-SSH rewrite can select the transport without producing a second identity or cache.
test('updates a named reference through an equivalent remote locator', (t) => {
  const { cache, cli, git, install, remote, workspace } = fixture(t);
  const guide = remote('guide');
  const ssh = 'ssh://git@example.test/team/guide.git';
  install();
  assert.equal(cli(['reference', 'add', guide.url, 'branch:main', '--record']).status, 0);
  const nextPin = guide.commit('new version');
  const repeated = cli(['reference', 'add', ssh, 'branch:main']);
  assert.equal(repeated.status, 0, repeated.stderr);
  assert.equal(repeated.json().references[0].commit, guide.pin);
  git(workspace, 'init', '-q');
  const result = cli(['reference', 'update', ssh, 'branch:main']);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.json().references[0].commit, nextPin);
  assert.equal(result.json().references[0].recorded, true);
  assert.equal(cli(['reference', 'list']).json().references.length, 1);
  assert.equal(readFileSync(join(cache, 'share/git/example.test/team/guide/refs/doctidex/commits', nextPin),
    'utf8').trim(), nextPin);
});

// Recursive restore preserves separate pins and keep-direct removes only the transitive installations.
test('keeps independent nested pins in a shared root and unloads them in bulk', (t) => {
  const { workspace, cli, install, remote } = fixture(t);
  const guide = remote('guide');
  const secondPin = guide.commit('new guide');
  install();
  const consumers = [remote('left'), remote('right')];
  for (const [index, consumer] of consumers.entries()) {
    mkdirSync(join(consumer.path, '.doctidex'));
    writeFileSync(join(consumer.path, '.doctidex', 'status.json'), JSON.stringify({
      formatVersion: 1,
      references: [{ url: guide.url, selector: { kind: 'branch', value: 'main' },
        commit: index === 0 ? guide.pin : secondPin }]
    }));
    consumer.commit('references guide');
    const added = cli(['reference', 'add', consumer.url, 'branch:main', '--record']);
    assert.equal(added.status, 0, added.stderr);
  }
  const contexts: string[] = cli(['reference', 'list']).json().references.map(({ path }: { path: string }) => path);
  assert.equal(cli(['restore', '--direct']).status, 0);
  for (const path of contexts) {
    assert.equal(cli(['reference', 'list'], path).json().references[0].availability, 'unloaded');
  }
  const restored = cli(['restore', '--all']);
  assert.equal(restored.status, 0, restored.stderr);
  for (const [index, path] of contexts.entries()) {
    const nested = cli(['reference', 'list'], path).json().references[0];
    assert.equal(realpathSync(nested.path),
      join(workspace, '.doctidex/share/git/example.test/team/guide', index === 0 ? guide.pin : secondPin));
  }
  const keepDirect = cli(['reference', 'remove', '--keep-direct']);
  assert.equal(keepDirect.status, 0, keepDirect.stderr);
  for (const path of contexts) {
    assert.equal(cli(['reference', 'list'], path).json().references[0].availability, 'unloaded');
  }
  assert.equal(existsSync(join(workspace, '.doctidex/share/git/example.test/team/guide', guide.pin)), false);
  assert.equal(existsSync(join(workspace, '.doctidex/share/git/example.test/team/guide', secondPin)), false);
});

// Two roots can populate one bare cache while a reader sees a consistent workspace snapshot.
test('coordinates a shared bare cache across roots independently of workspace reads', async (t) => {
  const { directory, workspace, cache, cli, install, concurrent, remote } = fixture(t);
  const guide = remote('guide');
  const otherWorkspace = join(directory, 'second');
  mkdirSync(otherWorkspace);
  install();
  install(otherWorkspace);
  const added = cli(['reference', 'add', guide.url, 'branch:main', '--record']);
  assert.equal(added.status, 0, added.stderr);
  const secondPin = guide.commit('second pin');
  const [firstWrite, secondWrite, read] = await Promise.all([
    concurrent(['reference', 'update', guide.url, 'branch:main']),
    concurrent(['reference', 'add', guide.url, 'branch:main', '--record'], otherWorkspace),
    concurrent(['reference', 'list'])
  ]);
  for (const result of [firstWrite, secondWrite, read]) assert.equal(result.status, 0, result.stderr);
  const observed = JSON.parse(read.stdout).references[0];
  assert.ok([guide.pin, secondPin].includes(observed.commit));
  assert.equal(observed.availability, 'loaded');
  const a = cli(['reference', 'list']).json().references[0];
  const b = cli(['reference', 'list'], otherWorkspace).json().references[0];
  assert.equal(a.commit, secondPin);
  assert.equal(b.commit, secondPin);
  assert.ok(realpathSync(a.path).startsWith(workspace + '/'));
  assert.ok(realpathSync(b.path).startsWith(otherWorkspace + '/'));
  assert.equal(existsSync(join(cache, 'share/git/example.test/team/guide/worktrees')), true);
});

// A recorded Skill version gates writes, stages an upgrade without overwriting local files, and exposes assistive reads.
test('stages an incompatible bundled Skill and resumes after agent-led migration', (t) => {
  const { workspace, cli, install, remote } = fixture(t);
  install();
  const skill = join(workspace, '.agents/skills/doctidex');
  const entry = join(skill, 'SKILL.md');
  writeFileSync(entry, readFileSync(entry, 'utf8').replace(/^version:.*$/m, 'version: 2.0.0'));
  const guide = remote('guide');
  const blocked = cli(['reference', 'add', guide.url, 'branch:main']);
  assert.notEqual(blocked.status, 0);
  assert.match(blocked.stderr, /version 2\.0\.0/);
  assert.equal(cli(['reference', 'list']).status, 0);
  const prepared = cli(['install']);
  assert.equal(prepared.status, 0, prepared.stderr);
  assert.equal(prepared.json().upgradeRequired, true);
  const staging = join(workspace, prepared.json().skill.stagingPath);
  assert.equal(existsSync(staging), true);
  const migration = join(workspace, '.skill-migration');
  cpSync(staging, migration, { recursive: true });
  rmSync(skill, { recursive: true });
  cpSync(migration, skill, { recursive: true });
  rmSync(migration, { recursive: true });
  assert.equal(cli(['status']).json().skill.compatibility, 'matched');
  assert.equal(cli(['reference', 'add', guide.url, 'branch:main']).status, 0);
});

// A pre-versioned bundle is treated as legacy and receives the same staged upgrade path.
test('stages an upgrade for a legacy bundled Skill without a version field', (t) => {
  const { workspace, cli, install } = fixture(t);
  install();
  const entry = join(workspace, '.agents/skills/doctidex/SKILL.md');
  writeFileSync(entry, readFileSync(entry, 'utf8').replace(/^version:.*\n/m, ''));
  const prepared = cli(['install']);
  assert.equal(prepared.status, 0, prepared.stderr);
  assert.equal(prepared.json().skill.compatibility, 'legacy');
  assert.equal(prepared.json().skill.stagingPath.endsWith('/' + packageVersion), true);
});

// A referenced repository may carry a different Skill version because only the owning root supplies active guidance.
test('does not check bundled Skill compatibility inside a referenced worktree', (t) => {
  const { cli, install, remote } = fixture(t);
  install();
  const guide = remote('guide');
  const referencedSkill = join(guide.path, '.agents/skills/doctidex');
  mkdirSync(referencedSkill, { recursive: true });
  writeFileSync(join(referencedSkill, 'SKILL.md'), [
    '---', 'name: doctidex', 'version: 2.0.0', 'description: old', '---', ''
  ].join('\n'));
  mkdirSync(join(guide.path, '.doctidex'));
  writeFileSync(join(guide.path, '.doctidex/status.json'), JSON.stringify({
    formatVersion: 1, skill: { path: '.agents/skills/doctidex' }, references: []
  }));
  guide.commit('referenced Skill');
  const added = cli(['reference', 'add', guide.url, 'branch:main', '--record']);
  assert.equal(added.status, 0, added.stderr);
  const path = cli(['reference', 'list']).json().references[0].path;
  const nested = cli(['status'], path);
  assert.equal(nested.status, 0, nested.stderr);
  assert.equal(nested.json().role, 'referenced');
  assert.equal(nested.json().skill.compatibility, 'matched');
});

// Fetch depth is an operation option, defaults to one commit, and supports bounded and complete-history aliases.
test('fetches the requested history depth without recording it in workspace state', (t) => {
  const { cache, cli, git, install, remote, workspace } = fixture(t);
  install();
  const shallow = remote('shallow');
  shallow.commit('shallow second');
  const shallowPin = shallow.commit('shallow third');
  assert.equal(cli(['reference', 'add', shallow.url, 'branch:main']).status, 0);
  const shallowCache = join(cache, 'share/git/example.test/team/shallow');
  assert.equal(git(shallowCache, 'rev-list', '--count', shallowPin), '1');

  const bounded = remote('bounded');
  bounded.commit('bounded second');
  const boundedPin = bounded.commit('bounded third');
  assert.equal(cli(['reference', 'add', bounded.url, 'branch:main', '--depth', '2']).status, 0);
  const boundedCache = join(cache, 'share/git/example.test/team/bounded');
  assert.equal(git(boundedCache, 'rev-list', '--count', boundedPin), '2');

  const full = remote('full');
  full.commit('full second');
  const fullPin = full.commit('full third');
  assert.equal(cli(['reference', 'add', full.url, 'branch:main', '--depth', 'full']).status, 0);
  const fullCache = join(cache, 'share/git/example.test/team/full');
  assert.equal(git(fullCache, 'rev-list', '--count', fullPin), '3');

  const zero = remote('zero');
  zero.commit('zero second');
  const zeroPin = zero.commit('zero third');
  assert.equal(cli(['reference', 'add', zero.url, 'branch:main', '--depth', '0']).status, 0);
  const zeroCache = join(cache, 'share/git/example.test/team/zero');
  assert.equal(git(zeroCache, 'rev-list', '--count', zeroPin), '3');
  assert.equal(readFileSync(join(workspace, '.doctidex/status.json'), 'utf8').includes('depth'), false);
});

// Update and restore apply depth only to fetches they perform, including full acquisition from a cold cache.
test('applies depth to update and restore without changing the saved pin contract', (t) => {
  const { cache, cli, git, install, remote } = fixture(t);
  install();
  const guide = remote('depth-workflow');
  assert.equal(cli(['reference', 'add', guide.url, 'branch:main', '--record']).status, 0);
  guide.commit('second');
  const updatedPin = guide.commit('third');
  const updated = cli(['reference', 'update', guide.url, 'branch:main', '--depth', '2']);
  assert.equal(updated.status, 0, updated.stderr);
  const cachePath = join(cache, 'share/git/example.test/team/depth-workflow');
  assert.equal(git(cachePath, 'rev-list', '--count', updatedPin), '2');
  assert.equal(updated.json().references[0].commit, updatedPin);
  const fullPin = guide.commit('fourth');
  const fullUpdated = cli(['reference', 'update', guide.url, 'branch:main', '--depth', 'full']);
  assert.equal(fullUpdated.status, 0, fullUpdated.stderr);
  assert.equal(git(cachePath, 'rev-list', '--count', fullPin), '4');
  assert.equal(fullUpdated.json().references[0].commit, fullPin);
  assert.equal(cli(['reference', 'remove', '--all']).status, 0);
  const coldCache = join(cache, 'cold');
  const restored = cli(['restore', '--depth', 'full'], undefined, undefined, { DOCTIDEX_HOME: coldCache });
  assert.equal(restored.status, 0, restored.stderr);
  assert.equal(git(join(coldCache, 'share/git/example.test/team/depth-workflow'), 'rev-list', '--count', fullPin), '4');
});

// Invalid depth values fail before a reference fetch or workspace mutation starts.
test('rejects invalid fetch depth values', (t) => {
  const { cli, install, remote } = fixture(t);
  install();
  const guide = remote('invalid-depth');
  for (const value of ['-1', '1.5', 'many']) {
    const result = cli(['reference', 'add', guide.url, 'branch:main', '--depth', value]);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /Depth/);
  }
});
