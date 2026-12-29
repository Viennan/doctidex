#!/usr/bin/env node
import { mkdirSync, mkdtempSync, renameSync, rmSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { coordinated, futurePath, inside, json, readText, safePath, stat } from './storage.ts';
import { manifest, repository, selector } from './model.ts';
import { discover, manifestFile, readLocal } from './workspace.ts';
import { execute } from './references.ts';
import type { Command, Selection } from './references.ts';
import { recover, transact } from './transaction.ts';
import { copySkillFiles, matchesSkillFiles } from './skill-files.ts';
import { inspectBundle, inspectSkill, packageVersion, skillError } from './skill.ts';
import type { FetchDepth } from './git.ts';

const usage = `Doctidex manages workspace references pinned to Git commits.

Install the bundled agent Skill with doctidex install.
Read .agents/skills/doctidex/SKILL.md to learn the workspace model
and how to use Doctidex safely and adapt scaffolding to your workspace.

Usage:
  doctidex [--workspace <directory>] status
  doctidex [--workspace <directory>] reference list
  doctidex [--workspace <directory>] reference add <url> <selector> [--record] [--depth <depth>]
  doctidex [--workspace <directory>] reference update <url> <branch-or-tag> [--depth <depth>]
  doctidex [--workspace <directory>] reference remove --ref <url> <selector> … [--forget | --temporary]
  doctidex [--workspace <directory>] reference remove --keep-direct | --all-temporary | --all | --auto
  doctidex [--workspace <directory>] restore [--depth <depth>] [--ref <url> <selector> … | --direct | --all]
  doctidex install [--path <directory>]

Selectors: branch:<name>, tag:<name>, commit:<full-id>.
--workspace selects an existing directory precisely. Restore defaults to direct references.
Add creates a temporary reference unless --record is set. Remove preserves recorded
pins unless --forget is set for an explicitly selected recorded reference.
DOCTIDEX_HOME overrides the default home cache at $HOME/.doctidex.
Fetch depth defaults to 1. Use --depth 0 or --depth full for complete history.
`;

function parseSelection(url: string | undefined, value: string | undefined): Selection {
  if (!url || !value) throw new Error('Expected a Git URL and a revision selector');
  return { url: repository(url).url, selector: selector(value) };
}

function parseDepth(value: string | undefined): FetchDepth {
  if (value === 'full' || value === '0') return 'full';
  if (!value || !/^[1-9]\d*$/.test(value)) throw new Error('Depth must be a positive integer, 0, or full');
  const depth = Number(value);
  if (!Number.isSafeInteger(depth)) throw new Error('Depth is too large');
  return depth;
}

function extractDepth(args: string[]) {
  const index = args.indexOf('--depth');
  if (index < 0) return { args, depth: 1 as FetchDepth, hadDepth: false };
  if (args.lastIndexOf('--depth') !== index || index + 1 >= args.length) {
    throw new Error('--depth requires one value and may be provided once');
  }
  const remaining = [...args];
  const value = remaining[index + 1];
  remaining.splice(index, 2);
  return { args: remaining, depth: parseDepth(value), hadDepth: true };
}

function scoped(args: string[]) {
  const selections: Selection[] = [];
  const options = new Set<string>();
  let depth: FetchDepth = 1;
  for (let index = 0; index < args.length; index++) {
    if (args[index] === '--ref') {
      selections.push(parseSelection(args[index + 1], args[index + 2]));
      index += 2;
    } else if (args[index] === '--depth') {
      if (depth !== 1 || args[index + 1] === undefined) {
        throw new Error('--depth requires one value and may be provided once');
      }
      depth = parseDepth(args[index + 1]);
      index++;
    } else {
      if (options.has(args[index])) throw new Error('Repeated option: ' + args[index]);
      options.add(args[index]);
    }
  }
  return { selections, options, depth };
}

function parse(args: string[]): Command {
  const extracted = extractDepth(args);
  const [action, subcommand] = extracted.args;
  if (action === 'status' && extracted.args.length === 1 && !extracted.hadDepth) return { kind: 'status' };
  if (action === 'reference' && subcommand === 'list' && extracted.args.length === 2 && !extracted.hadDepth) return { kind: 'list' };
  if (action === 'reference' && (subcommand === 'add' || subcommand === 'update') &&
      (extracted.args.length === 4 || (subcommand === 'add' && extracted.args.length === 5 && extracted.args[4] === '--record'))) {
    return { kind: subcommand, selection: parseSelection(extracted.args[2], extracted.args[3]),
      record: extracted.args.length === 5, depth: extracted.depth };
  }
  if (action === 'restore') {
    const { options, selections } = scoped(extracted.args.slice(1));
    if ([...options].some(option => option !== '--direct' && option !== '--all') ||
        options.size > 1 || (options.size && selections.length)) throw new Error('Choose one restoration mode');
    return { kind: 'restore', selections, mode: selections.length ? 'selected' : options.has('--all') ? 'all' : 'direct',
      depth: extracted.depth };
  }
  if (action === 'reference' && subcommand === 'remove') {
    if (extracted.hadDepth) throw new Error('--depth is only valid for add, update, and restore');
    const { options, selections } = scoped(extracted.args.slice(2));
    if (selections.length && options.size <= 1 &&
        [...options].every(option => option === '--forget' || option === '--temporary')) {
      return { kind: 'remove', mode: 'selected', selections,
        forget: options.has('--forget'), temporary: options.has('--temporary') };
    }
    for (const mode of ['keep-direct', 'all-temporary', 'all', 'auto'] as const) {
      if (!selections.length && options.size === 1 && options.has('--' + mode)) {
        return { kind: 'remove', mode, selections, forget: false, temporary: false };
      }
    }
    throw new Error('Choose one removal mode');
  }
  throw new Error('Invalid command or options. See doctidex --help.');
}

function portable(root: string, path: string) {
  return relative(root, path).split(sep).join('/');
}

function skillManifestFiles(context: ReturnType<typeof discover>, path: string) {
  if (context.manifest.skill?.path === path) return [];
  const files: { path: string; before: string | null; after: string }[] = [{
    path: manifestFile,
    before: context.manifestText ?? null,
    after: json({ ...context.manifest, skill: { path } })
  }];
  if (context.gitRoot) {
    const ignorePath = join(context.root, '.gitignore');
    const text = readText(ignorePath);
    const lines = new Set(text?.split(/\r?\n/) ?? []);
    const rules = ['/.doctidex/share/', '/.doctidex/local/'].filter(rule => !lines.has(rule));
    if (rules.length) files.push({ path: '.gitignore', before: text,
      after: (text ? text.replace(/\n?$/, '\n') : '') + rules.join('\n') + '\n' });
  }
  return files;
}

function publishSkillManifest(context: ReturnType<typeof discover>, path: string) {
  const files = skillManifestFiles(context, path);
  if (!files.length) return;
  const state = readLocal(context.root);
  transact(context.root, state, state, files, new Set(), new Set());
}

function installResult(root: string, manifest: ReturnType<typeof discover>['manifest'], target: string, version: string) {
  const skill = inspectSkill(root, manifest, version);
  const result: Record<string, unknown> = { path: join(target, 'SKILL.md'), skill };
  if (skill.compatibility === 'mismatched' || skill.compatibility === 'legacy') {
    result.upgradeRequired = true;
    result.diagnostic = 'Read the staged Skill at ' + (skill.stagingPath ?? join(target, version)) +
      ', update the canonical Skill and workspace scaffolding, then remove the staging directory.';
  }
  return result;
}

function install(path: string) {
  const destination = resolve(path);
  // Verify the intended location even if the trailing skills directories do not yet exist.
  let existing = destination;
  while (!stat(existing)) existing = dirname(existing);
  const context = discover(existing, false);
  if (context.role !== 'root') throw new Error('Cannot install Skills into a referenced workspace');
  if (context.state === 'recovery-needed') throw new Error('Workspace requires recovery before Skill installation');
  if (context.state !== 'managed' && context.state !== 'unmanaged') {
    throw new Error(context.diagnostic ?? 'Workspace is ' + context.state);
  }
  if (context.state === 'unmanaged' && !context.canInitialize) {
    throw new Error(context.gitRoot
      ? 'Select --workspace explicitly or run from the Git root: ' + context.gitRoot
      : 'Workspace cannot be initialized: ' + context.root);
  }
  if (!stat(existing)?.isDirectory()) throw new Error('Skill destination is not a directory: ' + existing);
  const physical = futurePath(destination);
  safePath(context.root, physical);
  if (!inside(context.root, physical)) throw new Error('Skill destination must be inside the workspace: ' + physical);
  const target = join(physical, 'doctidex');
  safePath(context.root, target);
  const recordPath = portable(context.root, target);
  if (context.manifest.skill && context.manifest.skill.path !== recordPath) {
    throw new Error('Workspace already records its bundled Skill at: ' + context.manifest.skill.path);
  }
  return coordinated('skill:' + physical, () => {
    const current = discover(existing, false);
    if (current.root !== context.root) throw new Error('Workspace changed during Skill installation');
    if (current.state !== 'managed' && current.state !== 'unmanaged') {
      throw new Error(current.diagnostic ?? 'Workspace is ' + current.state);
    }
    if (current.manifest.skill && current.manifest.skill.path !== recordPath) {
      throw new Error('Workspace already records its bundled Skill at: ' + current.manifest.skill.path);
    }
    const version = packageVersion();
    const bundle = fileURLToPath(new URL('bundled-skill/', import.meta.url));
    const existingBundle = inspectBundle(target);
    if (stat(target) && !existingBundle) throw new Error('Skill destination is occupied: ' + target);
    if (existingBundle?.version === version) {
      publishSkillManifest(current, recordPath);
      return installResult(context.root, { ...current.manifest, skill: { path: recordPath } }, target, version);
    }
    let createdTarget = false;
    let createdStaging = false;
    try {
      if (!existingBundle) {
        mkdirSync(physical, { recursive: true });
        const stage = mkdtempSync(join(physical, '.doctidex-skill-'));
        try {
          copySkillFiles(bundle, stage, version);
          renameSync(stage, target);
          createdTarget = true;
        } finally { rmSync(stage, { recursive: true, force: true }); }
      } else {
        const staging = join(target, version);
        if (stat(staging)) {
          if (!matchesSkillFiles(bundle, staging, version)) {
            throw new Error('Skill staging directory is occupied: ' + staging);
          }
        } else {
          copySkillFiles(bundle, staging, version);
          createdStaging = true;
        }
      }
      publishSkillManifest(current, recordPath);
      const nextManifest = { ...current.manifest, skill: { path: recordPath } };
      return installResult(context.root, nextManifest, target, version);
    } catch (error) {
      if (createdTarget) rmSync(target, { recursive: true, force: true });
      if (createdStaging) rmSync(join(target, version), { recursive: true, force: true });
      throw error;
    }
  });
}

function assistive(command: Command) {
  return command.kind === 'status' || command.kind === 'list';
}

function main(args: string[]) {
  if (!args.length || args.includes('--help') || args[0] === 'help') {
    process.stdout.write(usage);
    return;
  }
  if (args.length === 1 && args[0] === '--version') {
    process.stdout.write(JSON.parse(readText(fileURLToPath(new URL('../package.json', import.meta.url)))!).version + '\n');
    return;
  }
  let path = process.cwd();
  let exact = false;
  if (args[0] === '--workspace') {
    if (!args[1]) throw new Error('--workspace requires an existing directory');
    path = resolve(args[1]);
    exact = true;
    args = args.slice(2);
  }
  if (args[0] === 'install') {
    if (exact || (args.length !== 1 && !(args.length === 3 && args[1] === '--path'))) {
      throw new Error('Use doctidex install [--path <directory>]');
    }
    process.stdout.write(JSON.stringify(install(args[2] ?? '.agents/skills')) + '\n');
    return;
  }
  const command = parse(args);
  const first = discover(path, exact);
  const result = coordinated('workspace:' + first.root, () => {
    let context = discover(path, exact);
    if (context.root !== first.root) throw new Error('Workspace changed during discovery');
    if (context.state === 'recovery-needed' && command.kind !== 'status' && command.kind !== 'list') {
      recover(context.root);
      context = discover(path, exact);
      if (context.root !== first.root) throw new Error('Workspace changed during recovery');
    }
    const owningManifest = context.role === 'root' ? context.manifest
      : manifest(JSON.parse(readText(join(context.root, manifestFile))!));
    const skill = context.state === 'managed' || context.state === 'unmanaged'
      ? inspectSkill(context.root, owningManifest, packageVersion())
      : undefined;
    if (skill && !assistive(command) && skill.compatibility !== 'matched' &&
        skill.compatibility !== 'matched-with-staging') throw skillError(skill);
    return execute(context, command, skill);
  });
  process.stdout.write(JSON.stringify(result) + '\n');
}

try {
  main(process.argv.slice(2));
} catch (error) {
  process.stderr.write('doctidex: ' + (error as Error).message + '\n');
  process.exitCode = 1;
}
