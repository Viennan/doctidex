import assert from 'node:assert/strict';
import { chmodSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { delimiter, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { fixture } from './fixture.ts';

function releaseFixture(context: Parameters<typeof fixture>[0]) {
  const base = fixture(context);
  const project = join(base.directory, 'release-project');
  const scripts = join(project, 'scripts');
  const fakeBin = join(base.directory, 'fake-bin');
  mkdirSync(scripts, { recursive: true });
  mkdirSync(fakeBin);
  const releaseScript = new URL('../../scripts/release.ts', import.meta.url);
  writeFileSync(join(scripts, 'release.ts'), readFileSync(releaseScript));
  const metadataScript = new URL('../../scripts/release-metadata.ts', import.meta.url);
  writeFileSync(join(scripts, 'release-metadata.ts'), readFileSync(metadataScript));
  const verifyScript = new URL('../../scripts/verify-release.ts', import.meta.url);
  writeFileSync(join(scripts, 'verify-release.ts'), readFileSync(verifyScript));
  writeFileSync(join(project, 'package.json'), JSON.stringify({
    name: '@wh3r0/doctidex', version: '3.0.0-alpha.1', type: 'module',
    scripts: { release: 'node scripts/release.ts' }
  }));
  writeFileSync(join(project, 'package-lock.json'), JSON.stringify({
    name: '@wh3r0/doctidex', version: '3.0.0-alpha.1', packages: {
      '': { name: '@wh3r0/doctidex', version: '3.0.0-alpha.1' }
    }
  }));
  const ghLog = join(base.directory, 'gh.log');
  writeFileSync(ghLog, '');
  const fakeGh = join(fakeBin, 'gh');
  writeFileSync(fakeGh, `#!/usr/bin/env node
import { appendFileSync } from 'node:fs';
const args = process.argv.slice(2);
appendFileSync(process.env.GH_FIXTURE_LOG, JSON.stringify(args) + '\\n');
if (args[0] === 'api' && args[1] === 'user') {
  process.stdout.write((process.env.GH_FIXTURE_LOGIN || 'Viennan') + '\\n');
} else if (args[0] === 'api' && args[1].includes('/commits/')) {
  if (process.env.GH_FIXTURE_COMMIT === 'missing') process.exit(1);
  process.stdout.write(process.env.GH_FIXTURE_COMMIT + '\\n');
} else if (args[0] === 'api' && args[1].includes('/matching-refs/tags/')) {
  if (process.env.GH_FIXTURE_TAG === 'exists') {
    const tag = args[1].split('/').at(-1);
    process.stdout.write('commit\\t' + process.env.GH_FIXTURE_COMMIT + '\\n');
  } else if (process.env.GH_FIXTURE_TAG === 'mismatch') {
    process.stdout.write('commit\\t' + 'f'.repeat(40) + '\\n');
  } else {
    process.stdout.write('');
  }
} else if (args[0] === 'release' && args[1] === 'list') {
  if (process.env.GH_FIXTURE_RELEASE === 'exists') process.stdout.write('v3.0.0-alpha.1\\n');
  else process.stdout.write('');
} else if (args[0] === 'release' && args[1] === 'create') {
  process.stdout.write('release-created\\n');
} else {
  process.stderr.write('Unexpected gh invocation\\n');
  process.exit(2);
}
`);
  chmodSync(fakeGh, 0o755);
  base.git(project, 'init', '-q', '-b', 'main');
  base.git(project, 'config', 'user.name', 'Fixture');
  base.git(project, 'config', 'user.email', 'fixture@example.test');
  base.git(project, 'remote', 'add', 'origin', 'git@github.com:wh3r0/doctidex.git');
  base.git(project, 'add', '.');
  base.git(project, 'commit', '-qm', 'Prepare release fixture');
  const commit = base.git(project, 'rev-parse', 'HEAD');

  function run(args: string[], overrides: NodeJS.ProcessEnv = {}) {
    const result = spawnSync('npm', ['run', 'release', '--', ...args], {
      cwd: project,
      env: {
        ...base.env,
        PATH: fakeBin + delimiter + (base.env.PATH ?? ''),
        npm_config_cache: join(base.directory, 'npm-cache'),
        GH_FIXTURE_LOG: ghLog,
        GH_FIXTURE_COMMIT: base.git(project, 'rev-parse', 'HEAD'),
        GH_TOKEN: 'fixture-token',
        ...overrides
      },
      encoding: 'utf8'
    });
    if (result.error) throw result.error;
    return result;
  }

  function verify(tag: string, prerelease: boolean) {
    const result = spawnSync(process.execPath, [join(scripts, 'verify-release.ts'), tag, String(prerelease)], {
      cwd: project,
      env: base.env,
      encoding: 'utf8'
    });
    if (result.error) throw result.error;
    return result;
  }

  return { ...base, project, commit, ghLog, run, verify };
}

// The default invocation reports a release plan without using GH_TOKEN or calling gh.
test('release command defaults to a no-write preview', (context) => {
  const setup = releaseFixture(context);
  const result = setup.run(['--version', '3.0.0-alpha.1'], { GH_TOKEN: '' });

  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /v3\.0\.0-alpha\.1/);
  assert.match(result.stdout, /alpha/);
  assert.doesNotMatch(result.stdout, /fixture-token/);
  assert.equal(readFileSync(setup.ghLog, 'utf8'), '');
});

// A confirmed release targets the checked commit and marks semantic pre-releases correctly.
test('confirmed release creates a GitHub release for the explicit version', (context) => {
  const setup = releaseFixture(context);
  const result = setup.run(['--version', '3.0.0-alpha.1', '--confirm']);

  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /release-created/);
  const calls = readFileSync(setup.ghLog, 'utf8').trim().split('\n').map(line => JSON.parse(line));
  assert.deepEqual(calls[0].slice(0, 2), ['api', 'user']);
  assert.ok(calls[1][1].includes('/commits/' + setup.commit));
  assert.deepEqual(calls[2].slice(0, 2), ['release', 'list']);
  assert.ok(calls[3][1].includes('/matching-refs/tags/v3.0.0-alpha.1'));
  const release = calls[4];
  assert.deepEqual(release.slice(0, 3), ['release', 'create', 'v3.0.0-alpha.1']);
  assert.ok(release.includes('--target'));
  assert.ok(release.includes(setup.commit));
  assert.ok(release.includes('--prerelease'));
  assert.ok(release.includes('--generate-notes'));
  assert.ok(!release.includes('--verify-tag'));
});

// A requested version must match the manifest and root lockfile before any GitHub request.
test('release command rejects package version mismatches', (context) => {
  const setup = releaseFixture(context);
  const result = setup.run(['--version', '3.0.0-alpha.2', '--confirm']);

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /match package\.json and package-lock\.json/i);
  assert.equal(readFileSync(setup.ghLog, 'utf8'), '');
});

// The release command refuses to publish a source state that is not committed.
test('release command rejects a dirty checkout', (context) => {
  const setup = releaseFixture(context);
  writeFileSync(join(setup.project, 'uncommitted.txt'), 'fixture');
  const result = setup.run(['--version', '3.0.0-alpha.1', '--confirm']);

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /clean/i);
  assert.equal(readFileSync(setup.ghLog, 'utf8'), '');
});

// The local publisher only targets the repository configured in the release design.
test('release command rejects an unexpected origin', (context) => {
  const setup = releaseFixture(context);
  setup.git(setup.project, 'remote', 'set-url', 'origin', 'git@github.com:someone/else.git');
  const result = setup.run(['--version', '3.0.0-alpha.1', '--confirm']);

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /origin must point to wh3r0\/doctidex/);
  assert.equal(readFileSync(setup.ghLog, 'utf8'), '');
});

// The user's token must identify the expected GitHub account before tag creation.
test('release command rejects a token for the wrong GitHub account', (context) => {
  const setup = releaseFixture(context);
  const result = setup.run(['--version', '3.0.0-alpha.1', '--confirm'], {
    GH_FIXTURE_LOGIN: 'OtherUser'
  });

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Viennan/);
  const calls = readFileSync(setup.ghLog, 'utf8').trim().split('\n');
  assert.equal(calls.length, 1);
});

// A confirmed release cannot fall back to an unrelated stored gh login.
test('release command requires the explicitly configured GH_TOKEN', (context) => {
  const setup = releaseFixture(context);
  const result = setup.run(['--version', '3.0.0-alpha.1', '--confirm'], { GH_TOKEN: '' });

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /GH_TOKEN must be set/);
  assert.equal(readFileSync(setup.ghLog, 'utf8'), '');
});

// A release target must already exist in the GitHub repository.
test('release command rejects an unpushed commit', (context) => {
  const setup = releaseFixture(context);
  const result = setup.run(['--version', '3.0.0-alpha.1', '--confirm'], {
    GH_FIXTURE_COMMIT: 'missing'
  });

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /failed/);
  const calls = readFileSync(setup.ghLog, 'utf8').trim().split('\n');
  assert.equal(calls.length, 2);
});

// A leftover release tag at the exact commit can resume GitHub Release creation safely.
test('release command resumes when its exact tag exists without a GitHub Release', (context) => {
  const setup = releaseFixture(context);
  const result = setup.run(['--version', '3.0.0-alpha.1', '--confirm'], {
    GH_FIXTURE_TAG: 'exists'
  });

  assert.equal(result.status, 0, result.stderr);
  const calls = readFileSync(setup.ghLog, 'utf8').trim().split('\n').map(line => JSON.parse(line));
  const release = calls.at(-1) as string[];
  assert.ok(release.includes('--verify-tag'));
});

// A tag at another commit and a pre-existing GitHub Release are never repurposed.
test('release command rejects an occupied tag or GitHub Release', (context) => {
  const occupiedTag = releaseFixture(context);
  const tagResult = occupiedTag.run(['--version', '3.0.0-alpha.1', '--confirm'], {
    GH_FIXTURE_TAG: 'mismatch'
  });
  assert.notEqual(tagResult.status, 0);
  assert.match(tagResult.stderr, /does not point directly/);

  const existingRelease = releaseFixture(context);
  const releaseResult = existingRelease.run(['--version', '3.0.0-alpha.1', '--confirm'], {
    GH_FIXTURE_RELEASE: 'exists'
  });
  assert.notEqual(releaseResult.status, 0);
  assert.match(releaseResult.stderr, /already exists/);
});

// Stable versions use latest and are not marked as pre-releases.
test('release command maps stable versions to the latest distribution tag', (context) => {
  const setup = releaseFixture(context);
  const manifest = JSON.parse(readFileSync(join(setup.project, 'package.json'), 'utf8'));
  const lock = JSON.parse(readFileSync(join(setup.project, 'package-lock.json'), 'utf8'));
  manifest.version = '3.0.0';
  lock.version = '3.0.0';
  lock.packages[''].version = '3.0.0';
  writeFileSync(join(setup.project, 'package.json'), JSON.stringify(manifest));
  writeFileSync(join(setup.project, 'package-lock.json'), JSON.stringify(lock));
  setup.git(setup.project, 'add', '.');
  setup.git(setup.project, 'commit', '-qm', 'Prepare stable release fixture');
  const result = setup.run(['--version', '3.0.0', '--confirm']);

  assert.equal(result.status, 0, result.stderr);
  const calls = readFileSync(setup.ghLog, 'utf8').trim().split('\n').map(line => JSON.parse(line));
  const release = calls.at(-1) as string[];
  assert.match(result.stdout, /npm distribution tag: latest/);
  assert.ok(!release.includes('--prerelease'));
});

// Workflow validation derives npm metadata only from the matching release tag and package files.
test('workflow metadata check verifies the tag and exports the npm distribution tag', (context) => {
  const setup = releaseFixture(context);
  const valid = setup.verify('v3.0.0-alpha.1', true);
  const mismatched = setup.verify('v3.0.0-alpha.2', true);

  assert.equal(valid.status, 0, valid.stderr);
  assert.match(valid.stdout, /version=3\.0\.0-alpha\.1/);
  assert.match(valid.stdout, /dist_tag=alpha/);
  assert.notEqual(mismatched.status, 0);
});

// The release workflow keeps npm OIDC and GitHub package write credentials in separate jobs.
test('release workflow publishes the verified archive with registry-specific permissions', () => {
  const workflow = readFileSync(new URL('../../.github/workflows/release.yml', import.meta.url), 'utf8');
  const npmJob = workflow.split('  publish-npm:')[1].split('  publish-github-packages:')[0];
  const githubPackageJob = workflow.split('  publish-github-packages:')[1];

  assert.match(workflow, /release:\n\s+types: \[published\]/);
  assert.match(npmJob, /contents: read/);
  assert.match(npmJob, /id-token: write/);
  assert.doesNotMatch(npmJob, /packages: write/);
  assert.match(githubPackageJob, /packages: write/);
  assert.doesNotMatch(githubPackageJob, /id-token: write/);
  assert.match(workflow, /--provenance/);
  assert.match(workflow, /actions\/upload-artifact@v4/);
  assert.match(workflow, /actions\/download-artifact@v4/);
  assert.doesNotMatch(workflow, /GH_TOKEN/);
  assert.ok(workflow.indexOf('publish-npm:') < workflow.indexOf('publish-github-packages:'));
});
