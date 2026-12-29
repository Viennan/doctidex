import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { stat } from './storage.ts';

function content(path: string, entry: boolean, version?: string) {
  const text = readFileSync(path, 'utf8');
  if (!entry || !version) return Buffer.from(text);
  const line = /^version:.*$/m;
  return Buffer.from(line.test(text) ? text.replace(line, 'version: ' + version)
    : text.replace(/^(name:.*(?:\r?\n|$))/m, '$1version: ' + version + '\n'));
}

export function copySkillFiles(source: string, destination: string, version?: string, entry = true) {
  mkdirSync(destination, { recursive: true });
  for (const name of readdirSync(source)) {
    const from = join(source, name);
    const to = join(destination, name);
    // Materialize the linked documentation trees in the distributed bundle.
    if (statSync(from).isDirectory()) copySkillFiles(from, to, version, false);
    else writeFileSync(to, content(from, entry && name === 'SKILL.md', version), { flag: 'wx' });
  }
}

export function matchesSkillFiles(source: string, destination: string, version?: string, entry = true): boolean {
  if (!stat(destination)?.isDirectory()) return false;
  const sourceNames = readdirSync(source).sort();
  const destinationNames = readdirSync(destination).sort();
  if (sourceNames.length !== destinationNames.length || sourceNames.some((name, index) => name !== destinationNames[index])) {
    return false;
  }
  return sourceNames.every(name => {
    const from = join(source, name);
    const to = join(destination, name);
    return statSync(from).isDirectory() ? matchesSkillFiles(from, to, version, false)
      : stat(to)?.isFile() && content(from, entry && name === 'SKILL.md', version).equals(readFileSync(to));
  });
}
