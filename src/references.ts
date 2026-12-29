import { readlinkSync } from 'node:fs';
import { join, relative } from 'node:path';
import { barePath, checkGeneratedPaths, committedManifest, fetchPins, git, resolveReference, verifyWorktree, withCache } from './git.ts';
import type { FetchDepth } from './git.ts';
import { doctidexHome, installationKey, manifest, referenceKey, repository } from './model.ts';
import type { Manifest, Reference } from './model.ts';
import { pathsFor, projectLinks, reachable } from './graph.ts';
import { futurePath, inside, json, readText, safePath, stat } from './storage.ts';
import { transact } from './transaction.ts';
import { bindingKey, manifestFile, readLocal, worktreePath } from './workspace.ts';
import type { Binding, Context, LocalState } from './workspace.ts';
import type { SkillStatus } from './skill.ts';

export type Selection = Pick<Reference, 'url' | 'selector'>;
export type Command =
  | { kind: 'status' | 'list' }
  | { kind: 'add' | 'update'; selection: Selection; record: boolean; depth: FetchDepth }
  | { kind: 'restore'; mode: 'selected' | 'direct' | 'all'; selections: Selection[]; depth: FetchDepth }
  | { kind: 'remove'; mode: 'selected' | 'keep-direct' | 'all-temporary' | 'all' | 'auto';
      selections: Selection[]; forget: boolean; temporary: boolean };

function localBindings(context: Context, state: LocalState): Binding[] {
  const entries = context.manifest.references.map(ref => ({ source: context.source, ref, temporary: false }));
  if (!context.source) entries.push(...state.temporary.map(ref => ({ source: '', ref, temporary: true })));
  return entries;
}

function availabilityReader(root: string, state: LocalState) {
  const bindings = new Map(state.bindings.map(binding => [bindingKey(binding), binding.ref.commit]));
  const installations = new Map<string, string>();
  return (binding: Binding) => {
    const key = installationKey(binding.ref);
    const installation = state.installations[key];
    const path = join(root, pathsFor(binding.source, binding.ref).qualified);
    if (bindings.get(bindingKey(binding)) !== binding.ref.commit || !installation) {
      return { availability: 'unloaded' };
    }
    const checkout = worktreePath(root, key);
    if (!installations.has(key)) {
      safePath(root, checkout);
      installations.set(key, !stat(checkout) ? 'unloaded' :
        verifyWorktree(checkout, installation.cache, installation.ref.commit) ? 'loaded' : 'conflict');
    }
    const stateOfInstallation = installations.get(key)!;
    if (stateOfInstallation !== 'loaded') return { availability: stateOfInstallation };
    if (!binding.source && binding.ref.selector.kind === 'commit') return { availability: 'loaded', path: checkout };
    safePath(root, path);
    const entry = stat(path);
    if (!entry) return { availability: 'unloaded' };
    if (!entry.isSymbolicLink() || readlinkSync(path) !== relative(join(path, '..'), checkout)) {
      return { availability: 'conflict' };
    }
    return { availability: 'loaded', path };
  };
}

function matches(entries: Binding[], selections: Selection[], temporaryOnly = false) {
  return [...new Set(selections.map(referenceKey))].map(key => {
    const found = entries.filter(entry => referenceKey(entry.ref) === key && (!temporaryOnly || entry.temporary));
    if (!found.length) throw new Error('Reference not found: ' + key);
    if (found.length > 1) throw new Error('Conflicting recorded and temporary references: ' + key);
    return found[0];
  });
}

function allBindings(entries: Binding[]) {
  return matches(entries, entries.map(entry => entry.ref));
}

function keysOf(bindings: Binding[]) {
  return new Set(bindings.map(({ ref, source, temporary }) => source + '\0' + referenceKey(ref) + '\0' + temporary));
}

function cacheHome(root: string) {
  const home = futurePath(doctidexHome());
  if (inside(home, join(root, '.doctidex')) || inside(join(root, '.doctidex'), home)) {
    throw new Error('Workspace-managed storage overlaps the Doctidex home cache');
  }
  return home;
}

function planLoad(context: Context, state: LocalState, first: Binding[], recursive: boolean, depth: FetchDepth) {
  const requested = new Set<string>();
  const changed = new Set<string>([context.source]);
  const repairs = new Set<string>();
  const bindings = new Map(state.bindings.map(binding => [bindingKey(binding), binding]));
  if (context.source) state.manifests[context.source] = context.manifest;
  let frontier = first;
  let home: string | undefined;
  while (frontier.length) {
    const batch = new Map<string, Reference>();
    for (const binding of frontier) {
      const key = installationKey(binding.ref);
      if (!requested.has(key)) batch.set(key, binding.ref);
      bindings.set(bindingKey(binding), binding);
      changed.add(binding.source);
      repairs.add(pathsFor(binding.source, binding.ref).qualified);
      const selector = binding.ref.selector;
      if (selector.kind !== 'commit') repairs.add(join(pathsFor(binding.source, binding.ref).base, selector.value));
    }
    const toFetch: { ref: Reference; cache: string; home: string }[] = [];
    for (const [key, ref] of batch) {
      const path = worktreePath(context.root, key);
      safePath(context.root, path);
      const existing = state.installations[key];
      if (existing) {
        if (verifyWorktree(path, existing.cache, existing.ref.commit)) continue;
        if (stat(path)) throw new Error('Installation conflicts with its pin: ' + path);
        const suffix = '/share/git/' + repository(existing.ref.url).path;
        if (!existing.cache.endsWith(suffix)) throw new Error('Unexpected backing cache path: ' + existing.cache);
        toFetch.push({ ref, cache: existing.cache, home: existing.cache.slice(0, -suffix.length) || '/' });
        continue;
      }
      if (stat(path)) throw new Error('Installation path is occupied: ' + path);
      home ??= cacheHome(context.root);
      const cache = barePath(home, ref.url);
      state.installations[key] = { ref, cache };
      toFetch.push({ ref, cache, home });
    }
    for (const [cache, entries] of Map.groupBy(toFetch, entry => entry.cache)) {
      try {
        withCache(cache, () => {
          fetchPins(cache, entries[0].home, entries.map(entry => entry.ref), depth);
          for (const { ref } of entries) checkGeneratedPaths(cache, ref.commit);
        });
      } catch (error) {
        const refs = entries.map(({ ref }) => referenceKey(ref) + '@' + ref.commit).join(', ');
        const declaring = frontier.map(binding => binding.source || context.root);
        throw new Error('Cannot restore ' + refs + ' in ' + [...new Set(declaring)].join(', ') + ': ' + (error as Error).message);
      }
    }
    frontier = [];
    for (const [key, ref] of batch) {
      requested.add(key);
      if (!recursive) continue;
      if (!Object.hasOwn(state.manifests, key)) {
        try {
          const text = committedManifest(state.installations[key].cache, ref.commit);
          state.manifests[key] = text === null ? null : manifest(JSON.parse(text));
        } catch (error) {
          throw new Error('Invalid referenced workspace manifest at ' + key + ': ' + (error as Error).message);
        }
      }
      for (const child of state.manifests[key]?.references ?? []) {
        frontier.push({ source: key, ref: child, temporary: false });
      }
    }
  }
  state.bindings = [...bindings.values()];
  return { requested, changed, repairs };
}

function flush(context: Context, before: LocalState, next: LocalState, rootManifest: Manifest,
  changed: Set<string>, requested = new Set<string>(), repairs = new Set<string>(), writeManifest = false) {
  next.links = projectLinks(next, rootManifest, changed);
  const files: { path: string; before: string | null; after: string }[] = [];
  const gitWorkspace = context.role === 'root' ? context.gitRoot
    : git(context.root, ['rev-parse', '--show-toplevel'], true);
  if (gitWorkspace && git(context.root, ['ls-files', '-z', '--', '.doctidex/share', '.doctidex/local'])) {
    throw new Error('Workspace tracks reserved generated paths');
  }
  if (writeManifest || context.state === 'unmanaged') {
    const references = [...rootManifest.references].sort((a, b) =>
      referenceKey(a) < referenceKey(b) ? -1 : referenceKey(a) > referenceKey(b) ? 1 : 0);
    files.push({ path: manifestFile, before: context.manifestText ?? null, after: json({ ...rootManifest, references }) });
  } else if (context.manifestText !== undefined) {
    files.push({ path: manifestFile, before: context.manifestText, after: context.manifestText });
  }
  if (gitWorkspace) {
    const path = join(context.root, '.gitignore');
    const text = readText(path);
    const lines = new Set(text?.split(/\r?\n/) ?? []);
    const rules = ['/.doctidex/share/', '/.doctidex/local/'].filter(rule => !lines.has(rule));
    if (rules.length) files.push({ path: '.gitignore', before: text,
      after: (text ? text.replace(/\n?$/, '\n') : '') + rules.join('\n') + '\n' });
  }
  transact(context.root, before, next, files, requested, repairs);
}

function omit(keys: Set<string>, state: LocalState) {
  state.bindings = state.bindings.filter(({ ref, source }) => !keys.has(installationKey(ref)) && !keys.has(source));
  for (const key of keys) delete state.installations[key];
}

function remove(context: Context, before: LocalState, next: LocalState, command: Extract<Command, { kind: 'remove' }>) {
  const rootManifest = context.source ? manifest(JSON.parse(readText(join(context.root, manifestFile))!)) : context.manifest;
  const sources = new Set<string>([context.source]);
  let summary: Reference[] = [];
  let reclaimed: string[] = [];
  if (context.source) next.manifests[context.source] = context.manifest;
  if (command.mode === 'selected' || command.mode === 'all-temporary') {
    const selected = command.mode === 'selected'
      ? matches(localBindings(context, next), command.selections, command.temporary)
      : localBindings(context, next).filter(binding => binding.temporary);
    if (command.forget && (context.source || selected.some(binding => binding.temporary))) {
      throw new Error('--forget requires recorded references in the root workspace');
    }
    const selectedKeys = keysOf(selected);
    const clear = new Set(selected.filter(binding => binding.temporary).map(binding => referenceKey(binding.ref)));
    next.temporary = next.temporary.filter(ref => !clear.has(referenceKey(ref)));
    next.bindings = next.bindings.filter(binding => !selectedKeys.has(bindingKey(binding)));
    if (command.forget) {
      const forgotten = new Set(selected.map(binding => referenceKey(binding.ref)));
      rootManifest.references = rootManifest.references.filter(ref => !forgotten.has(referenceKey(ref)));
    }
    summary = selected.map(binding => binding.ref);
  } else {
    const observe = availabilityReader(context.root, next);
    const declaredAtRoot = new Map(localBindings(context, next).map(binding =>
      [bindingKey(binding), binding.ref.commit]));
    const live = next.bindings.filter(binding => {
      if (!binding.source && declaredAtRoot.get(bindingKey(binding)) !== binding.ref.commit) return false;
      const info = observe(binding);
      if (info.availability === 'conflict') throw new Error('Conflicting loaded binding: ' + referenceKey(binding.ref));
      return info.availability === 'loaded';
    });
    const kept = command.mode === 'all' ? [] : command.mode === 'keep-direct' ? live.filter(binding => !binding.source) : live;
    const installed = reachable({ ...next, bindings: kept });
    const orphaned = new Set(Object.keys(next.installations).filter(key => !installed.has(key)));
    reclaimed = [...orphaned];
    if (command.mode === 'all') next.temporary = [];
    next.bindings = kept;
    omit(orphaned, next);
    for (const { source } of before.bindings) sources.add(source);
  }
  flush(context, before, next, rootManifest, sources, undefined, undefined, command.forget);
  return { removed: summary, reclaimed };
}

export function execute(context: Context, command: Command, skill?: SkillStatus) {
  const info = { workspace: context.workspace, root: context.root, role: context.role, state: context.state,
    ...(skill ? { skill } : {}) };
  if (command.kind === 'status' && context.state !== 'managed') return { ...info, diagnostic: context.diagnostic };
  if (context.state !== 'managed' && !(context.state === 'unmanaged' && command.kind === 'add' && context.canInitialize)) {
    throw new Error(context.diagnostic ?? (context.state === 'unmanaged' && !context.canInitialize && context.gitRoot
      ? 'Select --workspace explicitly or run from the Git root: ' + context.gitRoot
      : 'Workspace is ' + context.state));
  }
  const before = readLocal(context.root);
  const entries = localBindings(context, before);
  if (command.kind === 'status' || command.kind === 'list') {
    const observe = availabilityReader(context.root, before);
    const references = entries.map(binding => ({ ...binding.ref, recorded: !binding.temporary,
      ...observe(binding) }));
    const tracked = context.role === 'root' && context.gitRoot
      ? git(context.root, ['ls-files', '--error-unmatch', '--', manifestFile], true) !== null : undefined;
    const ignored = tracked === false
      ? git(context.root, ['check-ignore', '--', manifestFile], true) !== null : undefined;
    return { ...info, references, tracked, ignored };
  }
  if (context.source && (command.kind === 'add' || command.kind === 'update' ||
      (command.kind === 'remove' && (command.mode !== 'selected' || command.forget)))) {
    throw new Error('Select the root workspace for this command: ' + context.root);
  }
  const next = structuredClone(before);
  if (command.kind === 'remove') return { ...info, ...remove(context, before, next, command) };

  const rootManifest = context.source ? manifest(JSON.parse(readText(join(context.root, manifestFile))!)) : context.manifest;
  let output: Binding[];
  let updateManifest = false;
  if (command.kind === 'restore') {
    if (context.source) {
      const observe = availabilityReader(context.root, before);
      const live = before.bindings.filter(binding => observe(binding).availability === 'loaded');
      if (!reachable({ ...before, bindings: live }).has(context.source)) {
        throw new Error('Restore a path to this installation from its owning root first');
      }
    }
    output = command.mode === 'selected' ? matches(entries, command.selections) : allBindings(entries);
  } else if ('selection' in command) {
    const key = referenceKey(command.selection);
    const old = entries.filter(entry => referenceKey(entry.ref) === key);
    if (old.length > 1) throw new Error('Resolve conflicting pins before adding or updating ' + key);
    if (command.kind === 'update' && (!old.length || command.selection.selector.kind === 'commit')) {
      throw new Error('Update requires an existing branch or tag reference');
    }
    const ref = command.kind === 'add' && old[0] ? old[0].ref
      : resolveReference(cacheHome(context.root), command.selection.url, command.selection.selector, command.depth);
    const temporary = old[0] ? old[0].temporary && !command.record : !command.record;
    next.temporary = next.temporary.filter(current => referenceKey(current) !== key);
    next.bindings = next.bindings.filter(binding => binding.source || referenceKey(binding.ref) !== key);
    if (temporary) next.temporary.push(ref);
    else {
      rootManifest.references = rootManifest.references.filter(current => referenceKey(current) !== key);
      rootManifest.references.push(ref);
      updateManifest = !old[0] || old[0].temporary || old[0].ref.commit !== ref.commit;
    }
    output = [{ source: '', ref, temporary }];
  } else throw new Error('Unsupported write command');

  const { changed, requested, repairs } = planLoad(context, next, output,
    command.kind === 'restore' && command.mode === 'all', command.depth);
  flush(context, before, next, rootManifest, changed, requested, repairs, updateManifest);
  const observe = availabilityReader(context.root, next);
  return { ...info, state: 'managed', references: output.map(binding =>
    ({ ...binding.ref, recorded: !binding.temporary, ...observe(binding) })) };
}
