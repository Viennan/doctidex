import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { test } from 'node:test';
import { fixture } from './fixture.ts';

// Verify the published README, license, CLI, and bundled Skill in a fresh consumer workspace.
test('packages and installs the CLI and restores a distributed manifest', (t) => {
  const { directory, workspace, env, cli, remote, git } = fixture(t);
  const staging = join(directory, 'package');
  mkdirSync(staging);
  cpSync(new URL('../../package.json', import.meta.url), join(staging, 'package.json'));
  for (const file of ['README.md', 'LICENSE']) {
    cpSync(new URL('../../' + file, import.meta.url), join(staging, file));
  }
  cpSync(new URL('../', import.meta.url), join(staging, 'src'), { recursive: true, verbatimSymlinks: true });
  cpSync(new URL('../../docs/', import.meta.url), join(staging, 'docs'), { recursive: true });
  const npm = (args: string[], cwd = staging) => execFileSync('npm',
    [...args, '--offline', '--no-audit', '--no-fund'], { cwd, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  const [pack] = JSON.parse(npm(['pack', '--json']));
  assert.equal(pack.name, '@wh3r0/doctidex');
  const install = join(directory, 'installed');
  npm(['install', '--prefix', install, '--ignore-scripts', join(staging, pack.filename)], workspace);
  const installedPackage = join(install, 'node_modules', '@wh3r0', 'doctidex');
  assert.equal(JSON.parse(readFileSync(join(installedPackage, 'package.json'), 'utf8')).license, 'MIT');
  for (const file of ['README.md', 'LICENSE']) {
    assert.deepEqual(readFileSync(join(installedPackage, file)), readFileSync(join(staging, file)));
  }
  const program = join(install, 'node_modules', '.bin', 'doctidex');

  const help = spawnSync(program, ['--help'], { cwd: workspace, env, encoding: 'utf8' });
  assert.equal(help.status, 0, help.stderr);
  assert.match(help.stdout, /\.agents\/skills\/doctidex\/SKILL\.md/);
  assert.equal(cli(['install'], workspace, program).status, 0);
  assert.equal(cli(['install'], workspace, program).status, 0);
  const skill = join(workspace, '.agents/skills/doctidex');
  const entry = join(skill, 'SKILL.md');
  const packageVersion = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')).version;
  assert.match(readFileSync(entry, 'utf8'), new RegExp('^version: ' + packageVersion + '$', 'm'));
  assert.match(readFileSync(entry, 'utf8'), /Also read and follow the referenced worktree's applicable/);
  const scaffolding = join(skill, 'scaffolding.md');
  const builderTemplate = join(skill, 'scaffolding-builder-template.md');
  const references = ['user', 'design'].flatMap(section => {
    const directory = join('docs', section);
    return readdirSync(join(staging, directory), { recursive: true, withFileTypes: true })
      .filter(file => file.isFile())
      .map(file => relative(staging, join(file.parentPath, file.name)));
  });
  const visited = new Set<string>();
  const bundleFiles = [entry, scaffolding, builderTemplate, ...references.map(name => join(skill, name))];
  for (const path of bundleFiles.filter(path => path.endsWith('.md'))) {
    const guide = readFileSync(path, 'utf8');
    for (const [, link] of guide.matchAll(/\[[^\]\n]*\]\(([^)\n]+)\)/g)) {
      const [file, anchor] = link.split('#');
      const target = file ? resolve(dirname(path), file) : path;
      assert.ok(target.startsWith(skill + '/'), 'Skill link escapes the installed bundle: ' + link);
      assert.ok(existsSync(target), 'Missing bundled reference: ' + link);
      if (anchor) {
        const headings = readFileSync(target, 'utf8').match(/^#+ .+$/gm) ?? [];
        const anchors = headings.map(heading => heading.replace(/^#+ /, '').toLowerCase()
          .replace(/[^\w\s-]/g, '').replace(/\s+/g, '-'));
        assert.ok(anchors.includes(anchor), 'Missing bundled heading: ' + link);
      }
      visited.add(target);
    }
  }
  assert.ok(visited.has(scaffolding), 'Skill cannot discover the scaffolding guide');
  assert.ok(visited.has(builderTemplate), 'Skill cannot discover the local builder template');
  assert.match(readFileSync(builderTemplate, 'utf8'), /^---\nname: example-org-handbook-scaffolding-builder\n/);
  for (const name of references) {
    const bundled = join(skill, name);
    if (name.endsWith('.md')) assert.ok(visited.has(bundled), 'Skill cannot discover ' + name);
    assert.ok(lstatSync(bundled).isFile(), 'Bundled reference must be a regular file: ' + name);
    assert.deepEqual(readFileSync(bundled), readFileSync(join(staging, name)));
  }
  assert.equal(existsSync(join(skill, 'docs/dev')), false);
  const edited = join(skill, 'docs/user/cli.md');
  writeFileSync(edited, 'local notes');
  assert.equal(cli(['install'], workspace, program).status, 0);
  assert.equal(readFileSync(edited, 'utf8'), 'local notes');
  assert.equal(existsSync(join(workspace, '.doctidex/status.json')), true);

  git(workspace, 'init', '-q');
  const remoteGuide = remote('guide');
  const added = cli(['reference', 'add', remoteGuide.url, 'branch:main', '--record'], workspace, program);
  assert.equal(added.status, 0, added.stderr);
  const manifest = readFileSync(join(workspace, '.doctidex/status.json'), 'utf8');
  git(workspace, 'add', '--', '.doctidex/status.json', '.gitignore');
  git(workspace, 'commit', '-qm', 'Record guide');
  assert.equal(cli(['status'], workspace, program).json().tracked, true);
  const distributed = join(directory, 'distributed');
  git(workspace, 'clone', '-q', '--', workspace, distributed);
  remoteGuide.commit('moved branch');
  assert.equal(cli(['status'], distributed, program).json().skill.compatibility, 'missing');
  assert.equal(cli(['install'], distributed, program).status, 0);
  assert.equal(cli(['status'], distributed, program).json().skill.compatibility, 'matched');
  assert.equal(cli(['status'], distributed, program).json().references[0].availability, 'unloaded');
  const coldCache = { DOCTIDEX_HOME: join(directory, 'distributed-cache') };
  const restored = cli(['restore'], distributed, program, coldCache);
  assert.equal(restored.status, 0, restored.stderr);
  assert.equal(restored.json().references[0].commit, remoteGuide.pin);
  assert.equal(readFileSync(join(distributed, '.doctidex/status.json'), 'utf8'), manifest);
  writeFileSync(join(distributed, 'sentinel'), 'untouched');
  assert.equal(cli(['reference', 'remove', '--all'], distributed, program, coldCache).status, 0);
  assert.equal(readFileSync(join(distributed, 'sentinel'), 'utf8'), 'untouched');
});
