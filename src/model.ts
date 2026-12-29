import { homedir } from 'node:os';
import { join, resolve } from 'node:path';

export type Selector = { kind: 'branch' | 'tag' | 'commit'; value: string };
export type Reference = { url: string; selector: Selector; commit: string };
export type SkillInstallation = { path: string };
export type Manifest = { formatVersion: 1; skill?: SkillInstallation; references: Reference[] };
export const emptyManifest = (): Manifest => ({ formatVersion: 1, references: [] });
const fullCommit = /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/;

export function doctidexHome(env: NodeJS.ProcessEnv = process.env) {
  if (env.DOCTIDEX_HOME === '') throw new Error('DOCTIDEX_HOME is empty');
  return resolve(env.DOCTIDEX_HOME ?? join(env.HOME || homedir(), '.doctidex'));
}

export function component(name: string) {
  const encoded = encodeURIComponent(name).replaceAll('~', '%7E');
  if (!encoded || encoded === '.' || encoded === '..') throw new Error('Invalid path component');
  return encoded;
}

export function repository(input: string) {
  const scp = input.match(/^([^@/:\s]+@)?([^/:\s]+):([^/].*)$/);
  const locator = scp && !input.includes('://')
    ? 'ssh://' + (scp[1] ?? '') + scp[2] + '/' + scp[3] : input;
  const match = locator.match(/^(https?|ssh):\/\/([^/?#]+)\/([^?#]+)$/i);
  if (!match) throw new Error('Expected an HTTP(S), SSH, or SCP-style Git URL');
  let url: URL;
  try {
    url = new URL(locator);
  } catch {
    throw new Error('Invalid Git URL');
  }
  if (url.password || (url.protocol !== 'ssh:' && url.username)) {
    throw new Error('Use Git credentials configuration with a credential-free locator');
  }
  const parts = match[3].replace(/\/$/, '').split('/').map((name) => decodeURIComponent(name));
  if (parts.length < 2 || parts.some((part) => !part || part === '.' || part === '..' || /[/\\\x00-\x1f]/.test(part))) {
    throw new Error('Invalid Git repository path');
  }
  const name = parts.pop()!.replace(/\.git$/, '');
  const owner = parts.join('/');
  const host = url.hostname.toLowerCase() + (url.port && !(url.protocol === 'ssh:' && url.port === '22') ? ':' + url.port : '');
  const identity = [host, owner, name];
  return { identity, path: identity.map(component).join('/'), url: locator };
}

export function selector(input: string): Selector {
  const at = input.indexOf(':');
  const kind = input.slice(0, at);
  const value = input.slice(at + 1);
  if (kind === 'commit' && fullCommit.test(value)) return { kind, value };
  if ((kind === 'branch' || kind === 'tag') && value &&
      !/[\x00-\x20\x7f~^:?*\[\\]/.test(value) && !value.includes('..') && !value.includes('@{') &&
      !value.endsWith('.') && value.split('/').every(part => part && !part.startsWith('.') && !part.endsWith('.lock'))) {
    return { kind, value };
  }
  throw new Error('Invalid selector. Use branch:<name>, tag:<name>, or commit:<full-id>');
}

export function revisionPath(revision: Selector) {
  if (revision.kind === 'commit') return revision.value;
  return revision.kind + '~' + revision.value.split('/').map(component).join('/') + '~';
}

export function referenceKey(ref: Pick<Reference, 'url' | 'selector'>) {
  return repository(ref.url).path + ':' + ref.selector.kind + ':' + ref.selector.value;
}

export function installationKey(ref: Reference) {
  return repository(ref.url).path + '/' + ref.commit;
}

export function manifest(value: unknown): Manifest {
  if (!value || typeof value !== 'object' || !('formatVersion' in value)) throw new Error('Invalid manifest');
  if (value.formatVersion !== 1) throw new UnsupportedFormat('Unsupported manifest format: ' + String(value.formatVersion));
  if (!('references' in value) || !Array.isArray(value.references)) throw new Error('Invalid manifest references');
  let skill: SkillInstallation | undefined;
  if ('skill' in value) {
    const candidate = value.skill;
    if (!candidate || typeof candidate !== 'object' || !('path' in candidate) || typeof candidate.path !== 'string' ||
        !candidate.path || candidate.path.startsWith('/') || candidate.path.includes('\\') ||
        candidate.path.split('/').some(part => !part || part === '.' || part === '..')) {
      throw new Error('Invalid manifest Skill installation');
    }
    skill = { path: candidate.path };
  }
  const seen = new Set<string>();
  const references = value.references.map((ref: Reference) => {
    if (!ref || typeof ref.url !== 'string' || typeof ref.commit !== 'string' || !fullCommit.test(ref.commit) ||
        !ref.selector || typeof ref.selector.value !== 'string') throw new Error('Invalid manifest reference');
    const revision = selector(ref.selector.kind + ':' + ref.selector.value);
    if (revision.kind === 'commit' && revision.value !== ref.commit) throw new Error('Commit selector and pin differ');
    const normalized = { url: repository(ref.url).url, selector: revision, commit: ref.commit };
    const key = referenceKey(normalized);
    if (seen.has(key)) throw new Error('Duplicate reference: ' + key);
    seen.add(key);
    return normalized;
  });
  return { formatVersion: 1, ...(skill ? { skill } : {}), references };
}

export class UnsupportedFormat extends Error {}
