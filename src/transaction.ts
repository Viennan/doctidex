import { mkdirSync, readlinkSync, readdirSync, renameSync, rmdirSync, symlinkSync, unlinkSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { randomUUID } from 'node:crypto';
import { git, verifyWorktree, withCache } from './git.ts';
import { atomicWrite, json, pruneParents, readText, safePath, stat } from './storage.ts';
import { localFile, manifestFile, pendingFile, share, validateLocal, worktreePath } from './workspace.ts';
import type { Installation, LocalState } from './workspace.ts';

type FileChange = { path: string; before: string | null; after: string };
type Transaction = {
  ready: boolean;
  previous: LocalState;
  next: LocalState;
  files: FileChange[];
  requested: string[];
  repairs: string[];
};

function targetText(root: string, path: string, key: string) {
  return relative(dirname(join(root, path)), worktreePath(root, key));
}

function linkValue(root: string, path: string) {
  const full = join(root, path);
  safePath(root, full);
  const entry = stat(full);
  if (!entry) return null;
  if (!entry.isSymbolicLink()) throw new Error('Reference path is occupied: ' + full);
  return readlinkSync(full);
}

function verifyLinks(root: string, tx: Transaction, recovering: boolean) {
  for (const path of new Set([...Object.keys(tx.previous.links), ...Object.keys(tx.next.links)])) {
    const old = tx.previous.links[path];
    const desired = tx.next.links[path];
    if (old === desired && !tx.repairs.includes(path)) continue;
    const actual = linkValue(root, path);
    if (actual === null || (old && actual === targetText(root, path, old)) ||
      (recovering && desired && actual === targetText(root, path, desired))) continue;
    throw new Error('Conflicting link: ' + join(root, path));
  }
}

function filesAgree(root: string, files: FileChange[], recovering: boolean) {
  for (const file of files) {
    const path = join(root, file.path);
    safePath(root, path);
    const current = readText(path);
    if (current !== file.before && (!recovering || current !== file.after)) {
      throw new Error('Managed file changed during operation: ' + path);
    }
  }
}

function ensureClean(path: string, generated: string[]) {
  const owned = new Set(generated);
  function verifyDirectory(directory: string) {
    if (!stat(directory)) return;
    if (!stat(directory)?.isDirectory()) throw new Error('Unrecognized generated path: ' + directory);
    for (const item of readdirSync(directory)) {
      const child = join(directory, item);
      if (owned.has(child)) continue;
      if (!stat(child)?.isDirectory()) throw new Error('Unrecognized file in installation: ' + child);
      verifyDirectory(child);
    }
  }
  verifyDirectory(join(path, '.doctidex/share'));
  if (git(path, ['status', '--porcelain', '--untracked-files=all', '--ignored=matching',
    '--', '.', ':(exclude).doctidex/share'])) {
    throw new Error('Installation contains local changes: ' + path);
  }
}

function removeInstallation(root: string, key: string, installation: Installation) {
  const path = worktreePath(root, key);
  safePath(root, path);
  if (stat(path)) {
    if (!verifyWorktree(path, installation.cache, installation.ref.commit)) {
      throw new Error('Cannot remove unverified worktree: ' + path);
    }
    withCache(installation.cache, () => git(installation.cache, ['worktree', 'remove', '--', path]));
  } else {
    withCache(installation.cache, () => {
      if (registered(installation.cache, path)) git(installation.cache, ['worktree', 'remove', '--', path]);
    });
  }
  pruneParents(path, join(root, share));
}

function registered(cache: string, path: string) {
  return git(cache, ['worktree', 'list', '--porcelain', '-z'])!.split('\0').includes('worktree ' + path);
}

function prepare(root: string, tx: Transaction) {
  for (const key of tx.requested) {
    const installation = tx.next.installations[key];
    const path = worktreePath(root, key);
    safePath(root, path);
    if (stat(path)) {
      if (tx.previous.installations[key] && verifyWorktree(path, installation.cache, installation.ref.commit)) continue;
      throw new Error('Installation path is occupied: ' + path);
    }
    mkdirSync(dirname(path), { recursive: true });
    withCache(installation.cache, () => {
      if (registered(installation.cache, path)) git(installation.cache, ['worktree', 'remove', '--', path]);
      git(installation.cache, ['worktree', 'add', '--detach', '--', path, installation.ref.commit]);
    });
  }
}

function publish(root: string, tx: Transaction) {
  verifyLinks(root, tx, true);
  filesAgree(root, tx.files, true);
  for (const path of Object.keys(tx.previous.links)) {
    if (tx.next.links[path] || linkValue(root, path) === null) continue;
    unlinkSync(join(root, path));
    const nested = path.lastIndexOf('/' + share + '/');
    const boundary = nested < 0 ? share : path.slice(0, nested + share.length + 1);
    pruneParents(join(root, path), join(root, boundary));
  }
  for (const [path, key] of Object.entries(tx.next.links)) {
    if (tx.previous.links[path] === key && !tx.repairs.includes(path)) continue;
    const target = targetText(root, path, key);
    if (linkValue(root, path) === target) continue;
    const full = join(root, path);
    mkdirSync(dirname(full), { recursive: true });
    const stage = join(dirname(full), '.doctidex-link-' + randomUUID());
    symlinkSync(target, stage);
    try { renameSync(stage, full); }
    finally { if (stat(stage)) unlinkSync(stage); }
  }
  for (const [key, installation] of Object.entries(tx.previous.installations)) {
    if (!tx.next.installations[key]) removeInstallation(root, key, installation);
  }
  for (const file of tx.files) {
    const path = join(root, file.path);
    if (readText(path) === file.after) continue;
    mkdirSync(dirname(path), { recursive: true });
    atomicWrite(path, file.after);
  }
  unlinkSync(join(root, pendingFile));
}

function abortPreparation(root: string, tx: PreparedTransaction) {
  for (const [key, installation] of Object.entries(tx.next.installations)) {
    if (!tx.previous.installations[key] || tx.missingBefore?.includes(key)) {
      removeInstallation(root, key, installation);
    }
  }
  unlinkSync(join(root, pendingFile));
  if (tx.files.some(file => file.path === '.doctidex/status.json' && file.before === null)) {
    removeEmpty(join(root, share));
    removeEmpty(join(root, '.doctidex/share'));
    removeEmpty(join(root, '.doctidex/local'));
    removeEmpty(join(root, '.doctidex'));
  }
}

function removeEmpty(path: string) {
  if (stat(path)?.isDirectory() && readdirSync(path).length === 0) rmdirSync(path);
}

type PreparedTransaction = Transaction & { missingBefore: string[] };

export function recover(root: string) {
  safePath(root, join(root, pendingFile));
  const text = readText(join(root, pendingFile));
  if (text === null) return;
  const tx: PreparedTransaction = JSON.parse(text);
  validateLocal(root, tx.previous);
  validateLocal(root, tx.next);
  if (typeof tx.ready !== 'boolean' || !Array.isArray(tx.files) || !Array.isArray(tx.requested) ||
      !Array.isArray(tx.repairs) || !Array.isArray(tx.missingBefore) ||
      tx.files.some(file => ![manifestFile, localFile, '.gitignore'].includes(file.path) ||
        (file.before !== null && typeof file.before !== 'string') || typeof file.after !== 'string') ||
      tx.requested.some(key => !Object.hasOwn(tx.next.installations, key)) ||
      tx.missingBefore.some(key => !tx.requested.includes(key)) ||
      tx.repairs.some(path => !Object.hasOwn(tx.next.links, path))) {
    throw new Error('Invalid operation journal');
  }
  if (tx.ready) publish(root, tx);
  else abortPreparation(root, tx);
}

export function transact(root: string, previous: LocalState, next: LocalState, files: FileChange[],
  requested: Set<string>, repairs: Set<string>) {
  const path = join(root, pendingFile);
  safePath(root, path);
  const old = readText(join(root, localFile));
  if (old !== json(next)) files.push({ path: localFile, before: old, after: json(next) });
  const tx: PreparedTransaction = { ready: false, previous, next, files, missingBefore: [],
    requested: [...requested], repairs: [...repairs].filter(path => Object.hasOwn(next.links, path)) };
  verifyLinks(root, tx, false);
  filesAgree(root, files, false);

  for (const [key, installation] of Object.entries(previous.installations)) {
    const checkout = worktreePath(root, key);
    if (next.installations[key] || !stat(checkout)) continue;
    if (!verifyWorktree(checkout, installation.cache, installation.ref.commit)) {
      throw new Error('Cannot remove unverified worktree: ' + checkout);
    }
    const prefix = relative(root, checkout) + '/' + share + '/';
    const generated = Object.keys(previous.links).filter(link => link.startsWith(prefix)).map(link => join(root, link));
    for (const link of generated) linkValue(root, relative(root, link));
    ensureClean(checkout, generated);
  }
  for (const key of requested) {
    const checkout = worktreePath(root, key);
    safePath(root, checkout);
    if (!stat(checkout)) tx.missingBefore.push(key);
    else if (!previous.installations[key]) throw new Error('Installation path is occupied: ' + checkout);
  }
  mkdirSync(dirname(path), { recursive: true });
  atomicWrite(path, json(tx));
  try {
    prepare(root, tx);
  } catch (error) {
    abortPreparation(root, tx);
    throw error;
  }
  tx.ready = true;
  atomicWrite(path, json(tx));
  publish(root, tx);
}
