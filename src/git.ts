import { spawnSync } from 'node:child_process';
import { mkdirSync, realpathSync } from 'node:fs';
import { join } from 'node:path';
import type { Reference, Selector } from './model.ts';
import { repository } from './model.ts';
import { coordinated, futurePath, safePath, stat } from './storage.ts';

export type FetchDepth = number | 'full';

const gitEnv: NodeJS.ProcessEnv = { ...process.env, GIT_TERMINAL_PROMPT: '0', GIT_OPTIONAL_LOCKS: '0' };
for (const key of ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_COMMON_DIR', 'GIT_INDEX_FILE',
  'GIT_OBJECT_DIRECTORY', 'GIT_ALTERNATE_OBJECT_DIRECTORIES', 'GIT_PREFIX', 'GIT_NAMESPACE']) delete gitEnv[key];

export function git(cwd: string, args: string[], allowFailure = false): string | null {
  const result = spawnSync('git', ['-C', cwd, '-c', 'core.hooksPath=/dev/null', ...args],
    { env: gitEnv, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
  if (result.error) throw result.error;
  if (result.status === 0) return result.stdout;
  if (allowFailure && result.status !== null) return null;
  throw new Error('Git ' + args[0] + ' failed: ' + (result.stderr.trim() || result.signal || String(result.status)));
}

export function gitRoot(cwd: string) {
  const root = git(cwd, ['rev-parse', '--show-toplevel'], true);
  if (root) return realpathSync(root.trim());
  const admin = git(cwd, ['rev-parse', '--absolute-git-dir'], true);
  if (admin) throw new Error('Git administrative directories are not workspaces: ' + cwd);
  return null;
}

export function barePath(home: string, url: string) {
  return join(home, 'share/git', repository(url).path);
}

export function withCache<T>(cache: string, action: () => T) {
  return coordinated('cache:' + cache, action);
}

export function ensureCache(cache: string, home: string, pin?: string) {
  safePath(home, cache);
  if (futurePath(cache) !== cache) throw new Error('Cache path spelling conflicts with an existing path: ' + cache);
  const existing = stat(cache);
  if (!existing) {
    mkdirSync(cache, { recursive: true });
    git(cache, ['init', '--bare', ...(pin?.length === 64 ? ['--object-format=sha256'] : [])]);
  } else if (!existing.isDirectory() || git(cache, ['rev-parse', '--is-bare-repository'], true)?.trim() !== 'true') {
    throw new Error('Cache path is occupied: ' + cache);
  }
}

function pinExists(cache: string, pin: string) {
  return git(cache, ['cat-file', '-t', pin], true)?.trim() === 'commit';
}

function fetchOptions(cache: string, depth: FetchDepth) {
  if (depth !== 'full') return ['--depth', String(depth)];
  return git(cache, ['rev-parse', '--is-shallow-repository'], true)?.trim() === 'true'
    ? ['--unshallow'] : [];
}

function fetch(cache: string, url: string, refs: string[], depth: FetchDepth) {
  git(cache, ['fetch', '--no-tags', '--no-recurse-submodules', ...fetchOptions(cache, depth), '--', url, ...refs]);
}

export function fetchPins(cache: string, home: string, references: Reference[], depth: FetchDepth = 1) {
  ensureCache(cache, home, references[0]?.commit);
  const missing = references.filter(ref => !pinExists(cache, ref.commit));
  const byUrl = Map.groupBy(missing, ref => ref.url);
  for (const [url, refs] of byUrl) {
    fetch(cache, url, [...new Set(refs.map(ref => ref.commit))], depth);
  }
  for (const { commit } of references) retain(cache, commit);
}

function retain(cache: string, pin: string) {
  if (!pinExists(cache, pin)) throw new Error('Commit unavailable: ' + pin);
  git(cache, ['update-ref', 'refs/doctidex/commits/' + pin, pin]);
}

export function resolveReference(home: string, url: string, selector: Selector, depth: FetchDepth = 1): Reference {
  const cache = barePath(home, url);
  return withCache(cache, () => {
    if (selector.kind === 'commit') {
      const ref = { url, selector, commit: selector.value };
      fetchPins(cache, home, [ref], depth);
      return ref;
    }
    const remoteRef = 'refs/' + (selector.kind === 'tag' ? 'tags/' : 'heads/') + selector.value;
    const advertised = git(process.cwd(), ['ls-remote', '--exit-code', '--', url, remoteRef, remoteRef + '^{}'])!;
    const lines = advertised.trim().split('\n').map(line => line.split('\t'));
    const expected = lines.find(line => line[1] === remoteRef + '^{}') ?? lines.find(line => line[1] === remoteRef);
    if (!expected || !/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(expected[0])) throw new Error('Remote selector not found');
    ensureCache(cache, home, expected[0]);
    fetch(cache, url, [remoteRef], depth);
    const commit = git(cache, ['rev-parse', 'FETCH_HEAD^{commit}'])!.trim();
    retain(cache, commit);
    return { url, selector, commit };
  });
}

export function committedManifest(cache: string, pin: string) {
  const tree = git(cache, ['ls-tree', '-z', pin, '--', '.doctidex'])!;
  if (tree && !tree.startsWith('040000 tree ')) throw new Error('Reserved .doctidex path is not a directory');
  const entry = git(cache, ['ls-tree', '-z', pin, '--', '.doctidex/status.json'])!;
  if (!entry) return null;
  if (!/^100[67][0-7]{2} blob /.test(entry)) throw new Error('Committed manifest must be a regular file');
  return git(cache, ['show', pin + ':.doctidex/status.json']);
}

export function checkGeneratedPaths(cache: string, pin: string) {
  if (git(cache, ['ls-tree', '-z', pin, '--', '.doctidex/share', '.doctidex/local'])) {
    throw new Error('Commit tracks reserved generated paths: ' + pin);
  }
  const directory = git(cache, ['ls-tree', '-z', pin, '--', '.doctidex'])!;
  if (directory && !directory.startsWith('040000 tree ')) throw new Error('Reserved .doctidex path is not a directory');
}

export function verifyWorktree(path: string, cache: string, commit: string) {
  if (!stat(path)?.isDirectory()) return false;
  safePath(path, join(path, '.git'));
  if (!stat(join(path, '.git'))?.isFile()) return false;
  const common = git(path, ['rev-parse', '--path-format=absolute', '--git-common-dir'], true)?.trim();
  const root = git(path, ['rev-parse', '--show-toplevel'], true)?.trim();
  return Boolean(common && root && futurePath(common) === cache && realpathSync(root) === path &&
    git(path, ['rev-parse', 'HEAD'], true)?.trim() === commit &&
    git(path, ['symbolic-ref', '-q', 'HEAD'], true) === null);
}
