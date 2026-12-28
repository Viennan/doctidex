import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { stat } from './storage.ts';

export function copySkillFiles(source: string, destination: string) {
  mkdirSync(destination, { recursive: true });
  for (const name of readdirSync(source)) {
    const from = join(source, name);
    const to = join(destination, name);
    // Materialize the linked documentation trees in the distributed bundle.
    if (statSync(from).isDirectory()) copySkillFiles(from, to);
    else writeFileSync(to, readFileSync(from), { flag: 'wx' });
  }
}

export function matchesSkillFiles(source: string, destination: string): boolean {
  if (!stat(destination)?.isDirectory()) return false;
  return readdirSync(source).every(name => {
    const from = join(source, name);
    const to = join(destination, name);
    return statSync(from).isDirectory() ? matchesSkillFiles(from, to)
      : stat(to)?.isFile() && readFileSync(from).equals(readFileSync(to));
  });
}
