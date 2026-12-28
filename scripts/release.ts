import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { releaseMetadata } from './release-metadata.ts';

type PackageManifest = {
  name?: string;
  version?: string;
};

type Lockfile = {
  name?: string;
  version?: string;
  packages?: Record<string, PackageManifest | undefined>;
};

type ReleaseOptions = {
  version: string;
  confirmed: boolean;
};

const repository = 'wh3r0/doctidex';
const expectedMaintainer = 'Viennan';
const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function fail(message: string): never {
  throw new Error(message);
}

function command(name: string, args: string[]): string {
  const result = spawnSync(name, args, {
    cwd: projectRoot,
    encoding: 'utf8',
    env: process.env
  });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    const detail = result.stderr.trim();
    fail(`${name} ${args.join(' ')} failed${detail ? `\n${detail}` : ''}`);
  }
  return result.stdout.trim();
}

function readOptions(args: string[]): ReleaseOptions {
  if (args.includes('--help')) {
    process.stdout.write(
      'Usage: npm run release -- --version <semver> [--confirm]\n' +
      'Without --confirm, the command validates and previews the release only.\n'
    );
    process.exit(0);
  }

  let version: string | undefined;
  let confirmed = false;
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === '--version') {
      if (version !== undefined || !args[index + 1] || args[index + 1].startsWith('--')) {
        fail('--version must be provided exactly once with a value.');
      }
      version = args[index + 1];
      index += 1;
    } else if (arg === '--confirm') {
      if (confirmed) fail('--confirm must be provided at most once.');
      confirmed = true;
    } else {
      fail(`Unknown argument ${arg}. Run with --help for usage.`);
    }
  }
  if (!version) fail('A release version is required with --version.');
  return { version, confirmed };
}

function readReleaseMetadata(version: string) {
  const manifest = JSON.parse(readFileSync(resolve(projectRoot, 'package.json'), 'utf8')) as PackageManifest;
  const lockfile = JSON.parse(readFileSync(resolve(projectRoot, 'package-lock.json'), 'utf8')) as Lockfile;
  return releaseMetadata(version, manifest, lockfile);
}

function validateCheckout(): string {
  const origin = command('git', ['remote', 'get-url', 'origin']);
  const expectedOrigins = [
    'git@github.com:wh3r0/doctidex.git',
    'https://github.com/wh3r0/doctidex.git',
    'ssh://git@github.com/wh3r0/doctidex.git'
  ];
  if (!expectedOrigins.includes(origin)) fail(`origin must point to ${repository}.`);

  if (command('git', ['status', '--porcelain', '--untracked-files=all'])) {
    fail('The checkout must be clean before creating a release.');
  }
  return command('git', ['rev-parse', 'HEAD']);
}

function release(version: string, confirmed: boolean): void {
  const identity = readReleaseMetadata(version);
  const commit = validateCheckout();

  process.stdout.write(
    `Release plan for ${repository}\n` +
    `  Version: ${version}\n` +
    `  Tag: ${identity.tag}\n` +
    `  Commit: ${commit}\n` +
    `  npm distribution tag: ${identity.distTag}\n` +
    '  Destinations: npmjs and GitHub Packages\n'
  );

  if (!confirmed) {
    process.stdout.write('Preview only. Add --confirm to create the GitHub Release.\n');
    return;
  }
  if (!process.env.GH_TOKEN) fail('GH_TOKEN must be set to create the GitHub Release.');

  const login = command('gh', ['api', 'user', '--jq', '.login']);
  if (login.toLowerCase() !== expectedMaintainer.toLowerCase()) {
    fail(`GH_TOKEN must authenticate as ${expectedMaintainer}, not ${login}.`);
  }

  const remoteCommit = command('gh', [
    'api', `repos/${repository}/commits/${commit}`, '--jq', '.sha'
  ]);
  if (remoteCommit.toLowerCase() !== commit.toLowerCase()) {
    fail(`Commit ${commit} is not available in ${repository}. Push it before releasing.`);
  }

  const releases = command('gh', [
    'release', 'list', '--repo', repository, '--limit', '1000', '--json', 'tagName', '--jq', '.[].tagName'
  ]).split('\n').filter(Boolean);
  if (releases.includes(identity.tag)) {
    fail(`GitHub Release ${identity.tag} already exists.`);
  }

  const tagRef = command('gh', [
    'api', `repos/${repository}/git/matching-refs/tags/${identity.tag}`,
    '--jq', `.[] | select(.ref == "refs/tags/${identity.tag}") | [.object.type, .object.sha] | @tsv`
  ]).trim();
  if (tagRef) {
    const [objectType, objectSha] = tagRef.split('\t');
    if (objectType !== 'commit' || objectSha.toLowerCase() !== commit.toLowerCase()) {
      fail(`Tag ${identity.tag} already exists and does not point directly to commit ${commit}.`);
    }
  }

  const args = [
    'release', 'create', identity.tag,
    '--repo', repository,
    '--target', commit,
    '--title', identity.tag,
    '--generate-notes'
  ];
  if (tagRef) args.push('--verify-tag');
  if (identity.prerelease) args.push('--prerelease');
  process.stdout.write('Creating and publishing the GitHub Release.\n');
  process.stdout.write(command('gh', args) + '\n');
}

try {
  const options = readOptions(process.argv.slice(2));
  release(options.version, options.confirmed);
} catch (error) {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
}
