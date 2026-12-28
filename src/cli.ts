#!/usr/bin/env node
import { mkdirSync, mkdtempSync, realpathSync, renameSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { futurePath, readText, safePath, stat, coordinated } from './storage.ts';
import { repository, selector } from './model.ts';
import { discover } from './workspace.ts';
import { execute } from './references.ts';
import type { Command, Selection } from './references.ts';
import { recover } from './transaction.ts';
import { copySkillFiles, matchesSkillFiles } from './skill-files.ts';

const usage = `Doctidex manages workspace references pinned to Git commits.

Install the bundled agent Skill with doctidex install.
Read .agents/skills/doctidex/SKILL.md to learn the workspace model
and how to use Doctidex safely and adapt scaffolding to your workspace.

Usage:
  doctidex [--workspace <directory>] status
  doctidex [--workspace <directory>] reference list
  doctidex [--workspace <directory>] reference add <url> <selector> [--record]
  doctidex [--workspace <directory>] reference update <url> <branch-or-tag>
  doctidex [--workspace <directory>] reference remove --ref <url> <selector> … [--forget | --temporary]
  doctidex [--workspace <directory>] reference remove --keep-direct | --all-temporary | --all | --auto
  doctidex [--workspace <directory>] restore [--ref <url> <selector> … | --direct | --all]
  doctidex install [--path <directory>]

Selectors: branch:<name>, tag:<name>, commit:<full-id>.
--workspace selects an existing directory precisely. Restore defaults to direct references.
Add creates a temporary reference unless --record is set. Remove preserves recorded
pins unless --forget is set for an explicitly selected recorded reference.
DOCTIDEX_HOME overrides the default home cache at $HOME/.doctidex.
`;

function parseSelection(url: string | undefined, value: string | undefined): Selection {
  if (!url || !value) throw new Error('Expected a Git URL and a revision selector');
  return { url: repository(url).url, selector: selector(value) };
}

function scoped(args: string[]) {
  const selections: Selection[] = [];
  const options = new Set<string>();
  for (let index = 0; index < args.length; index++) {
    if (args[index] === '--ref') {
      selections.push(parseSelection(args[index + 1], args[index + 2]));
      index += 2;
    } else {
      if (options.has(args[index])) throw new Error('Repeated option: ' + args[index]);
      options.add(args[index]);
    }
  }
  return { selections, options };
}

function parse(args: string[]): Command {
  const [action, subcommand] = args;
  if (action === 'status' && args.length === 1) return { kind: 'status' };
  if (action === 'reference' && subcommand === 'list' && args.length === 2) return { kind: 'list' };
  if (action === 'reference' && (subcommand === 'add' || subcommand === 'update') &&
      (args.length === 4 || (subcommand === 'add' && args.length === 5 && args[4] === '--record'))) {
    return { kind: subcommand, selection: parseSelection(args[2], args[3]), record: args.length === 5 };
  }
  if (action === 'restore') {
    const { options, selections } = scoped(args.slice(1));
    if ([...options].some(option => option !== '--direct' && option !== '--all') ||
        options.size > 1 || (options.size && selections.length)) throw new Error('Choose one restoration mode');
    return { kind: 'restore', selections, mode: selections.length ? 'selected' : options.has('--all') ? 'all' : 'direct' };
  }
  if (action === 'reference' && subcommand === 'remove') {
    const { options, selections } = scoped(args.slice(2));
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

function install(path: string) {
  const destination = resolve(path);
  // Verify the intended location even if the trailing skills directories do not yet exist.
  let existing = destination;
  while (!stat(existing)) existing = dirname(existing);
  const context = discover(existing, false);
  if (context.role !== 'root') throw new Error('Cannot install Skills into a referenced workspace');
  if (!stat(existing)?.isDirectory()) throw new Error('Skill destination is not a directory: ' + existing);
  const physical = futurePath(destination);
  safePath(realpathSync(existing), physical);
  return coordinated('skill:' + physical, () => {
    const target = join(physical, 'doctidex');
    const bundle = fileURLToPath(new URL('bundled-skill/', import.meta.url));
    if (stat(target)) {
      if (matchesSkillFiles(bundle, target)) return { path: join(target, 'SKILL.md') };
      throw new Error('Skill destination is occupied: ' + target);
    }
    mkdirSync(physical, { recursive: true });
    const stage = mkdtempSync(join(physical, '.doctidex-skill-'));
    try {
      copySkillFiles(bundle, stage);
      renameSync(stage, target);
    } finally { rmSync(stage, { recursive: true, force: true }); }
    return { path: join(target, 'SKILL.md') };
  });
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
    return execute(context, command);
  });
  process.stdout.write(JSON.stringify(result) + '\n');
}

try {
  main(process.argv.slice(2));
} catch (error) {
  process.stderr.write('doctidex: ' + (error as Error).message + '\n');
  process.exitCode = 1;
}
