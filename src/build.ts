import { chmodSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { fileURLToPath } from 'node:url';
import { copySkillFiles } from './skill-files.ts';
import { packageVersion } from './skill.ts';

// Publish ordinary ESM because Node does not strip TypeScript from installed packages.
const output = new URL('../dist/', import.meta.url);
mkdirSync(output, { recursive: true });
for (const name of ['cli', 'model', 'storage', 'git', 'workspace', 'graph', 'transaction', 'references', 'skill-files', 'skill']) {
  const source = readFileSync(new URL(name + '.ts', import.meta.url), 'utf8');
  const executable = stripTypeScriptTypes(source).replace(/(from ['"]\.\/[\w-]+)\.ts(['"])/g, '$1.mjs$2');
  const destination = new URL(name + '.mjs', output);
  writeFileSync(destination, executable);
  if (name === 'cli') chmodSync(destination, 0o755);
}

// Copy documentation links as files so an installed package can stand on its own.
const bundle = new URL('bundled-skill/', output);
rmSync(bundle, { recursive: true, force: true });
copySkillFiles(fileURLToPath(new URL('bundled-skill/', import.meta.url)), fileURLToPath(bundle), packageVersion());
