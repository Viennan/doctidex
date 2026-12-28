import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync, realpathSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { fixture } from './fixture.ts';

// Verify pinned restore after a branch move and that temporary removal preserves recorded references.
test('records pins, unloads them, and restores a selected batch on demand', (t) => {
  const { workspace, cli, remote } = fixture(t);
  const a = remote('guide');
  const b = remote('other');
  assert.equal(cli(['status']).json().state, 'unmanaged');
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
  const { workspace, cli, remote, git } = fixture(t);
  const guide = remote('guide');
  git(workspace, 'init', '-q');
  const child = join(workspace, 'child');
  mkdirSync(child);
  assert.notEqual(cli(['reference', 'add', guide.url, 'branch:main'], child).status, 0);
  assert.equal(existsSync(join(workspace, '.doctidex')), false);
  assert.equal(existsSync(join(child, '.doctidex')), false);
  const add = cli(['--workspace', '.', 'reference', 'add', guide.url, 'branch:main', '--record'], child);
  assert.equal(add.status, 0, add.stderr);
  assert.equal(cli(['status'], child).json().root, child);
  assert.equal(git(workspace, 'check-ignore', 'child/.doctidex/share/test'), 'child/.doctidex/share/test');
});

// A nested restore uses the declaring commit's pins while storing worktrees at the owning root.
test('loads pinned outgoing references from a selected installation', (t) => {
  const { workspace, cli, remote } = fixture(t);
  const guide = remote('guide');
  const a = remote('a');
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
  const { cli, concurrent, remote } = fixture(t);
  const a = remote('a'), b = remote('b');
  const results = await Promise.all([a, b].map((r) => concurrent(
    ['reference', 'add', r.url, 'branch:main', '--record'])));
  for (const result of results) assert.equal(result.status, 0, result.stderr);
  assert.equal(cli(['reference', 'list']).json().references.length, 2);
});

// An unloaded pin beyond the selected batch is harmless, and a failed batch leaves prior bindings intact.
test('limits restore to the selected scope and repairs a manually deleted link', (t) => {
  const { workspace, cli, remote } = fixture(t);
  const guide = remote('guide');
  const other = remote('other');
  mkdirSync(join(workspace, '.doctidex'));
  const missing = '1234567890123456789012345678901234567890';
  writeFileSync(join(workspace, '.doctidex/status.json'), JSON.stringify({ formatVersion: 1, references: [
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
  const { workspace, cli, remote, git } = fixture(t);
  const guide = remote('guide');
  const other = remote('other');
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
  const { cli, remote, git } = fixture(t);
  const guide = remote('guide');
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
  const { directory, env, workspace, cli, remote } = fixture(t);
  const guide = remote('guide');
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
  const { cache, cli, git, remote, workspace } = fixture(t);
  const guide = remote('guide');
  const ssh = 'ssh://git@example.test/team/guide.git';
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
  const { workspace, cli, remote } = fixture(t);
  const guide = remote('guide');
  const secondPin = guide.commit('new guide');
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
  const { directory, workspace, cache, cli, concurrent, remote } = fixture(t);
  const guide = remote('guide');
  const otherWorkspace = join(directory, 'second');
  mkdirSync(otherWorkspace);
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
