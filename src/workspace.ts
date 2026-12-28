import { lstatSync, realpathSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { emptyManifest, installationKey, manifest, referenceKey, UnsupportedFormat } from './model.ts';
import type { Manifest, Reference } from './model.ts';
import { committedManifest, gitRoot, verifyWorktree } from './git.ts';
import { inside, readText, safePath, stat } from './storage.ts';

export type Installation = { ref: Reference; cache: string };
export type Binding = { source: string; ref: Reference; temporary: boolean };
export type LocalState = {
  temporary: Reference[];
  installations: Record<string, Installation>;
  bindings: Binding[];
  links: Record<string, string>;
  manifests: Record<string, Manifest | null>;
};
export const emptyLocal = (): LocalState => ({
  temporary: [], installations: {}, bindings: [], links: {}, manifests: {}
});
export const share = '.doctidex/share/git';
export const localFile = '.doctidex/local/state.json';
export const pendingFile = '.doctidex/local/operation.json';
export const manifestFile = '.doctidex/status.json';
export const worktreePath = (root: string, key: string) => join(root, share, key);
export const sourcePath = (root: string, source: string) => source ? worktreePath(root, source) : root;
export const bindingKey = (binding: Binding) => binding.source + '\0' + referenceKey(binding.ref) + '\0' + binding.temporary;

export type Context = {
  root: string;
  workspace: string;
  source: string;
  role: 'root' | 'referenced' | 'leaf';
  state: 'managed' | 'unmanaged' | 'recovery-needed' | 'invalid' | 'unsupported';
  diagnostic?: string;
  gitRoot: string | null;
  canInitialize: boolean;
  manifest: Manifest;
  manifestText?: string;
};

export function readLocal(root: string): LocalState {
  const path = join(root, localFile);
  safePath(root, path);
  const text = readText(path);
  if (!text) return emptyLocal();
  return validateLocal(root, JSON.parse(text));
}

export function validateLocal(root: string, state: LocalState): LocalState {
  if (!Array.isArray(state.temporary) || !Array.isArray(state.bindings) ||
      !state.installations || !state.links || !state.manifests) throw new Error('Invalid local state');
  for (const [key, installation] of Object.entries(state.installations)) {
    if (installationKey(validateReference(installation.ref)) !== key ||
        typeof installation.cache !== 'string' || resolve(installation.cache) !== installation.cache) {
      throw new Error('Invalid local installation: ' + key);
    }
  }
  state.temporary.forEach(validateReference);
  for (const binding of state.bindings) {
    if ((binding.source && !Object.hasOwn(state.installations, binding.source)) ||
        typeof binding.temporary !== 'boolean' ||
        !Object.hasOwn(state.installations, installationKey(validateReference(binding.ref)))) {
      throw new Error('Invalid local binding');
    }
  }
  for (const [path, key] of Object.entries(state.links)) {
    const source = path.slice(share.length + 1).split('/' + share + '/')[0];
    const nested = path.includes('/' + share + '/');
    if (resolve(root, path) !== join(root, path) || path.startsWith('/') ||
        !path.split('/').every(part => part && part !== '..' && part !== '.') ||
        !path.startsWith(share + '/') || !Object.hasOwn(state.installations, key) ||
        (nested && !Object.hasOwn(state.installations, source))) {
      throw new Error('Invalid managed link: ' + path);
    }
  }
  for (const value of Object.values(state.manifests)) if (value !== null) manifest(value);
  return state;
}

function validateReference(ref: Reference) {
  return manifest({ formatVersion: 1, references: [ref] }).references[0];
}

function inspect(root: string): Pick<Context, 'state' | 'manifest' | 'manifestText' | 'diagnostic'> {
  try {
    safePath(root, join(root, manifestFile));
    safePath(root, join(root, pendingFile));
    if (stat(join(root, pendingFile))) return { state: 'recovery-needed', manifest: emptyManifest() };
    for (const layout of ['.doctidex/share', share]) {
      const entry = stat(join(root, layout));
      if (entry && !entry.isDirectory()) throw new Error('Reserved path is not a directory: ' + layout);
    }
    const text = readText(join(root, manifestFile));
    if (text !== null) return { state: 'managed', manifest: manifest(JSON.parse(text)), manifestText: text };
    const directory = join(root, '.doctidex');
    if (stat(directory)) throw new Error('Doctidex directory exists without a manifest: ' + directory);
    return { state: 'unmanaged', manifest: emptyManifest() };
  } catch (error) {
    return { state: error instanceof UnsupportedFormat ? 'unsupported' : 'invalid',
      manifest: emptyManifest(), diagnostic: (error as Error).message };
  }
}

function ancestors(path: string) {
  const directories = [path];
  while (dirname(path) !== path) {
    path = dirname(path);
    directories.push(path);
  }
  return directories;
}

function restricted(path: string) {
  return dirname(path) === path || path === homedir();
}

export function discover(start: string, exact: boolean): Context {
  const physical = realpathSync(start);
  if (!lstatSync(physical).isDirectory()) throw new Error('Expected a workspace directory: ' + start);
  const parents = ancestors(physical);
  for (const root of parents.toReversed()) {
    const storage = join(root, '.doctidex/share');
    if (!inside(storage, physical)) continue;
    const owner = inspect(root);
    if (owner.state === 'recovery-needed') {
      return { ...owner, root, workspace: physical, source: '', role: 'referenced', gitRoot: null, canInitialize: false };
    }
    if (owner.state !== 'managed') throw new Error('Cannot verify root of managed share: ' + storage);
    const matches = Object.entries(readLocal(root).installations).filter(([key]) => inside(worktreePath(root, key), physical));
    if (matches.length !== 1) throw new Error('Cannot verify installation ownership: ' + physical);
    const [source, installation] = matches[0];
    const workspace = worktreePath(root, source);
    safePath(root, workspace);
    if ((exact && physical !== workspace) || !verifyWorktree(workspace, installation.cache, installation.ref.commit)) {
      throw new Error('Expected the root of a verified installation: ' + workspace);
    }
    try {
      const text = committedManifest(installation.cache, installation.ref.commit);
      return { root, workspace, source, role: text === null ? 'leaf' : 'referenced', state: 'managed',
        manifest: text === null ? emptyManifest() : manifest(JSON.parse(text)), gitRoot: workspace, canInitialize: false };
    } catch (error) {
      return { root, workspace, source, role: 'referenced', gitRoot: workspace, canInitialize: false,
        state: error instanceof UnsupportedFormat ? 'unsupported' : 'invalid',
        diagnostic: (error as Error).message, manifest: emptyManifest() };
    }
  }
  for (const parent of parents.slice(1)) {
    if (parent.endsWith('/.doctidex')) throw new Error('Doctidex metadata directories are not workspaces: ' + parent);
  }
  if (physical.endsWith('/.doctidex')) throw new Error('Doctidex metadata directories are not workspaces: ' + physical);

  const checkout = gitRoot(physical);
  const candidates = exact ? [physical] : checkout
    ? parents.filter(parent => inside(checkout, parent) && !restricted(parent))
    : parents.slice(0, parents.findIndex(restricted));
  let workspace = physical;
  let result = inspect(physical);
  if (!exact && !restricted(physical)) {
    for (const candidate of candidates) {
      result = inspect(candidate);
      if (result.state !== 'unmanaged') {
        workspace = candidate;
        break;
      }
    }
  }
  if (restricted(workspace)) throw new Error('Select a workspace outside the filesystem root and user home');
  return { ...result, root: workspace, workspace, source: '', role: 'root', gitRoot: checkout,
    canInitialize: result.state === 'unmanaged' && (exact || !checkout || checkout === physical) };
}
