import { createHash, randomUUID } from 'node:crypto';
import {
  lstatSync, mkdirSync, openSync, closeSync, readFileSync, readdirSync, realpathSync,
  renameSync, rmdirSync, unlinkSync, writeFileSync, fsyncSync
} from 'node:fs';
import { basename, dirname, isAbsolute, join, relative, sep } from 'node:path';

export function absent(error: unknown) {
  return (error as NodeJS.ErrnoException).code === 'ENOENT';
}

export function stat(path: string) {
  try { return lstatSync(path); }
  catch (error) { if (!absent(error)) throw error; }
}

export function inside(parent: string, child: string) {
  const rest = relative(parent, child);
  return !isAbsolute(rest) && rest !== '..' && !rest.startsWith('..' + sep);
}

export function safePath(root: string, path: string) {
  if (!inside(root, path)) throw new Error('Path escapes managed directory: ' + path);
  let parent = dirname(path);
  while (parent !== root && inside(root, parent)) {
    const entry = stat(parent);
    if (entry && !entry.isDirectory()) throw new Error('Managed parent is not a directory: ' + parent);
    parent = dirname(parent);
  }
}

export function readText(path: string) {
  const entry = stat(path);
  if (!entry) return null;
  if (!entry.isFile()) throw new Error('Expected a regular file: ' + path);
  return readFileSync(path, 'utf8');
}

export function atomicWrite(path: string, text: string) {
  const stage = join(dirname(path), '.doctidex-write-' + randomUUID());
  const fd = openSync(stage, 'wx');
  try {
    try {
      writeFileSync(fd, text);
      fsyncSync(fd);
    } finally { closeSync(fd); }
    renameSync(stage, path);
  } finally {
    if (stat(stage)) unlinkSync(stage);
  }
}

export const json = (value: unknown) => JSON.stringify(value, null, 2) + '\n';

export function futurePath(path: string): string {
  if (stat(path)) return realpathSync(path);
  return join(futurePath(dirname(path)), basename(path));
}

function alive(pid: number) {
  try { process.kill(pid, 0); return true; }
  catch (error) { return (error as NodeJS.ErrnoException).code !== 'ESRCH'; }
}

function pause() {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 15);
}

/** Each contender owns a uniquely named ticket. A dead owner cannot block a later operation. */
export function coordinated<T>(resource: string, operation: () => T): T {
  const uid = process.getuid?.() ?? 0;
  const runtime = process.env.XDG_RUNTIME_DIR || '/tmp';
  const directory = join(realpathSync(runtime), 'doctidex-locks-' + uid);
  try { mkdirSync(directory, { mode: 0o700 }); }
  catch (error) { if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error; }
  const info = lstatSync(directory);
  if (!info.isDirectory() || info.uid !== uid || (info.mode & 0o077)) throw new Error('Unsafe lock directory');
  const prefix = createHash('sha256').update(resource.normalize('NFC').toLowerCase()).digest('hex') + '-';
  const name = prefix + process.pid + '-' + randomUUID();
  const path = join(directory, name);
  const tickets = () => readdirSync(directory).filter(candidate => candidate.startsWith(prefix)).flatMap(candidate => {
    const pid = Number(candidate.slice(prefix.length).split('-')[0]);
    if (!pid || candidate === name) return [];
    if (!alive(pid)) {
      try { unlinkSync(join(directory, candidate)); }
      catch (error) { if (!absent(error)) throw error; }
      return [];
    }
    try { return [{ candidate, number: Number(readFileSync(join(directory, candidate), 'utf8')) }]; }
    catch (error) { if (absent(error)) return []; throw error; }
  });

  // The empty file marks a contender choosing a ticket. Readers wait until it has published a number.
  writeFileSync(path, '', { flag: 'wx' });
  try {
    const number = 1 + Math.max(0, ...tickets().map(ticket => ticket.number));
    atomicWrite(path, String(number));
    const timeout = Date.now() + 120_000;
    while (tickets().some(ticket => !ticket.number ||
      ticket.number < number || (ticket.number === number && ticket.candidate < name))) {
      if (Date.now() > timeout) throw new Error('Timed out waiting for another Doctidex command: ' + resource);
      pause();
    }
    return operation();
  } finally { unlinkSync(path); }
}

export function pruneParents(path: string, stop: string) {
  for (let parent = dirname(path); parent !== stop && inside(stop, parent); parent = dirname(parent)) {
    try { rmdirSync(parent); }
    catch (error) {
      if (absent(error)) continue;
      if ((error as NodeJS.ErrnoException).code === 'ENOTEMPTY') return;
      throw error;
    }
  }
}
