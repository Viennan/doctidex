import { readFileSync, realpathSync } from 'node:fs';
import { basename, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Manifest } from './model.ts';
import { inside, readText, safePath, stat } from './storage.ts';

export type SkillCompatibility =
  | 'matched' | 'matched-with-staging' | 'unregistered' | 'legacy'
  | 'mismatched' | 'missing' | 'unrecognized' | 'unavailable';

export type SkillStatus = {
  path?: string;
  version?: string;
  expectedVersion: string;
  compatibility: SkillCompatibility;
  stagingPath?: string;
  diagnostic?: string;
};

const semver = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?(?:\+([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?$/;

export function packageVersion() {
  const path = fileURLToPath(new URL('../package.json', import.meta.url));
  const version = JSON.parse(readFileSync(path, 'utf8')).version;
  if (typeof version !== 'string' || !semver.test(version)) throw new Error('Invalid package version');
  return version;
}

function frontmatter(path: string) {
  const text = readText(path);
  if (text === null) return null;
  const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(text);
  if (!match) return null;
  const fields = new Map<string, string>();
  for (const line of match[1].split(/\r?\n/)) {
    const field = /^([A-Za-z][A-Za-z0-9_-]*):[ \t]*(.*)$/.exec(line);
    if (field) fields.set(field[1], field[2].trim());
  }
  return { name: fields.get('name'), version: fields.get('version') };
}

export function inspectBundle(path: string) {
  if (basename(path) !== 'doctidex' || !stat(path)?.isDirectory()) return null;
  const entry = join(path, 'SKILL.md');
  const metadata = frontmatter(entry);
  if (!metadata || metadata.name !== 'doctidex') return null;
  if (metadata.version !== undefined && !semver.test(metadata.version)) return null;
  return metadata;
}

function pathFromRoot(root: string, path: string) {
  const absolute = join(root, path);
  safePath(root, absolute);
  if (stat(absolute)) {
    const physical = realpathSync(absolute);
    if (!inside(root, physical)) throw new Error('Skill path escapes workspace: ' + path);
  }
  return absolute;
}

function portable(root: string, path: string) {
  return relative(root, path).split(sep).join('/');
}

export function inspectSkill(root: string, manifest: Manifest, expectedVersion = packageVersion()): SkillStatus {
  if (!manifest.skill) return { expectedVersion, compatibility: 'unregistered' };
  const path = manifest.skill.path;
  let absolute: string;
  try { absolute = pathFromRoot(root, path); }
  catch (error) {
    return { path, expectedVersion, compatibility: 'unrecognized', diagnostic: (error as Error).message };
  }
  const bundle = inspectBundle(absolute);
  if (!bundle) {
    return { path, expectedVersion, compatibility: stat(absolute) ? 'unrecognized' : 'missing' };
  }
  if (bundle.version === undefined) {
    const staging = join(absolute, expectedVersion);
    return { path, expectedVersion, compatibility: 'legacy',
      ...(stat(staging)?.isDirectory() ? { stagingPath: portable(root, staging) } : {}) };
  }
  if (bundle.version !== expectedVersion) {
    const staging = join(absolute, expectedVersion);
    return { path, version: bundle.version, expectedVersion, compatibility: 'mismatched',
      ...(stat(staging)?.isDirectory() ? { stagingPath: portable(root, staging) } : {}) };
  }
  const staging = join(absolute, expectedVersion);
  if (stat(staging)?.isDirectory()) {
    return { path, version: bundle.version, expectedVersion, compatibility: 'matched-with-staging',
      stagingPath: portable(root, staging) };
  }
  return { path, version: bundle.version, expectedVersion, compatibility: 'matched' };
}

export function skillError(status: SkillStatus) {
  const observed = status.version ? 'version ' + status.version : status.compatibility;
  const path = status.path ?? '(unregistered)';
  return new Error('Bundled Skill at ' + path + ' is ' + observed + ', but this CLI requires version ' +
    status.expectedVersion + '. Run doctidex install to prepare the Skill upgrade.');
}
