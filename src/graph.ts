import { join, relative } from 'node:path';
import { installationKey, referenceKey, repository, revisionPath } from './model.ts';
import type { Reference, Manifest } from './model.ts';
import { share } from './workspace.ts';
import type { LocalState } from './workspace.ts';

export function reachable(state: LocalState) {
  const outgoing = Map.groupBy(state.bindings, binding => binding.source);
  const seen = new Set<string>(['']);
  const pending = [''];
  for (const source of pending) {
    for (const { ref } of outgoing.get(source) ?? []) {
      const target = installationKey(ref);
      if (!seen.has(target)) {
        seen.add(target);
        pending.push(target);
      }
    }
  }
  seen.delete('');
  return seen;
}

export function pathsFor(source: string, ref: Reference) {
  const base = join(share, ...(source ? [source, share] : []), repository(ref.url).path);
  const qualified = join(base, revisionPath(ref.selector));
  return { base, qualified };
}

function pathKey(path: string) {
  return path.normalize('NFC').toLowerCase();
}

function conflicts(left: string, right: string) {
  const a = pathKey(left);
  const b = pathKey(right);
  return a === b || a.startsWith(b + '/') || b.startsWith(a + '/');
}

export function projectLinks(state: LocalState, rootManifest: Manifest, sources: Set<string>) {
  const replacements: Record<string, string> = {};
  const direct = Map.groupBy(state.bindings, binding => binding.source);
  for (const source of sources) {
    const declarations = source ? state.manifests[source]?.references ?? []
      : [...rootManifest.references, ...state.temporary];
    const links = direct.get(source) ?? [];
    const all = new Map(declarations.map(ref => [referenceKey(ref), ref]));
    for (const { ref } of links) all.set(referenceKey(ref), ref);
    const aliases: { path: string; key: string }[] = [];
    const qualified: string[] = [];
    for (const [key, ref] of all) {
      const path = pathsFor(source, ref);
      qualified.push(path.qualified);
      if (ref.selector.kind !== 'commit' &&
          ref.selector.value.split('/').every(part => /^[A-Za-z0-9_.-]+$/.test(part))) {
        aliases.push({ path: join(path.base, ref.selector.value), key });
      }
    }
    // A full object name is reserved even if the worktree has not been loaded.
    for (const installation of Object.keys(state.installations)) {
      if (!source) qualified.push(join(share, installation));
    }

    for (const { ref } of links) {
      const { qualified: path } = pathsFor(source, ref);
      const target = installationKey(ref);
      if (source || ref.selector.kind !== 'commit') assign(replacements, path, target);
      const key = referenceKey(ref);
      const alias = aliases.find(item => item.key === key);
      if (alias && !/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/i.test(ref.selector.value.split('/')[0]) &&
          !qualified.some(reserved => conflicts(reserved, alias.path)) &&
          !aliases.some(other => other !== alias && conflicts(other.path, alias.path))) {
        assign(replacements, alias.path, target);
      }
    }
  }

  const retained = Object.fromEntries(Object.entries(state.links).filter(([path]) => {
    const source = linkSource(path);
    return !sources.has(source);
  }));
  return { ...retained, ...replacements };
}

function assign(links: Record<string, string>, path: string, target: string) {
  if (Object.keys(links).some(existing => existing !== path && conflicts(existing, path)) ||
      (Object.hasOwn(links, path) && links[path] !== target)) throw new Error('Reference path collision: ' + path);
  links[path] = target;
}

export function linkSource(path: string) {
  const rest = relative(share, path);
  const marker = '/' + share + '/';
  const offset = rest.indexOf(marker);
  return offset < 0 ? '' : rest.slice(0, offset);
}
