import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { isAbsolute, join, relative } from 'node:path';
import { futurePath } from '../storage.ts';
import type { TestContext } from 'node:test';

const root = realpathSync(new URL('../../', import.meta.url));
const scratch = join(root, '.tmp');

export function fixture(test: TestContext) {
  mkdirSync(scratch, { recursive: true });
  if (realpathSync(scratch) !== scratch) throw new Error('Unsafe test directory');
  const directory = mkdtempSync(join(scratch, 'test-'));
  const home = join(directory, 'home');
  const temp = join(directory, 'temp');
  const cache = join(directory, 'doctidex-home');
  const remotes = join(directory, 'remotes');
  const workspace = join(directory, 'workspace');
  for (const path of [home, temp, remotes, workspace]) mkdirSync(path);
  const env = {
    PATH: process.env.PATH,
    HOME: directory, USERPROFILE: directory, TMPDIR: temp, TEMP: temp, TMP: temp,
    XDG_CONFIG_HOME: home, XDG_CACHE_HOME: home, XDG_DATA_HOME: home, XDG_RUNTIME_DIR: temp,
    DOCTIDEX_HOME: cache, npm_config_cache: join(home, 'npm-cache'),
    GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: join(home, '.gitconfig'),
    GIT_ALLOW_PROTOCOL: 'file', GIT_TERMINAL_PROMPT: '0', LC_ALL: 'C',
    GIT_CEILING_DIRECTORIES: directory,
    GIT_AUTHOR_NAME: 'Fixture', GIT_AUTHOR_EMAIL: 'fixture@example.test',
    GIT_COMMITTER_NAME: 'Fixture', GIT_COMMITTER_EMAIL: 'fixture@example.test'
  };
  function check(path: string) {
    const relativePath = relative(directory, path);
    if (isAbsolute(relativePath) || relativePath === '..' || relativePath.startsWith('../')) {
      throw new Error('Fixture path escapes the run directory');
    }
  }
  for (const path of [home, temp, cache, remotes, workspace]) check(path);
  test.after(() => rmSync(directory, { recursive: true, force: true }));
  writeFileSync(env.GIT_CONFIG_GLOBAL,
    `[url "file://${remotes}/"]\n insteadOf = https://example.test/team/\n insteadOf = ssh://git@example.test/team/\n`);
  function git(cwd: string, ...args: string[]) {
    check(cwd);
    return execFileSync('git', ['-C', cwd, '-c', 'core.hooksPath=/dev/null', ...args],
      { env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  }
  function remote(name: string) {
    const path = join(remotes, name + '.git');
    mkdirSync(path);
    git(path, 'init', '-q', '-b', 'main');
    const commit = (content: string) => {
      writeFileSync(join(path, 'guide.md'), content);
      git(path, 'add', '.');
      git(path, 'commit', '-qm', content);
      return git(path, 'rev-parse', 'HEAD');
    };
    const pin = commit(name);
    return { path, pin, commit, url: 'https://example.test/team/' + name + '.git' };
  }
  const entry = join(root, 'src', 'cli.ts');
  function cli(args: string[], cwd = workspace, program = entry, overrides: NodeJS.ProcessEnv = {}) {
    check(realpathSync(cwd));
    const runEnv = { ...env, ...overrides };
    for (const location of ['DOCTIDEX_HOME', 'HOME', 'TMPDIR', 'XDG_RUNTIME_DIR'] as const) {
      if (!runEnv[location] || !isAbsolute(runEnv[location])) throw new Error('Missing isolated ' + location);
      check(futurePath(runEnv[location]));
    }
    const result = spawnSync(process.execPath, [program, ...args], { cwd, env: runEnv, encoding: 'utf8' });
    if (result.error) throw result.error;
    return { ...result, json: () => JSON.parse(result.stdout) };
  }
  function install(cwd = workspace) {
    const result = cli(['install'], cwd);
    if (result.status !== 0) throw new Error(result.stderr);
    return result;
  }
  function concurrent(args: string[], cwd = workspace) {
    check(realpathSync(cwd));
    return new Promise<{ status: number | null; stdout: string; stderr: string }>((resolve, reject) => {
      const child = spawn(process.execPath, [entry, ...args], { cwd, env });
      let stdout = '', stderr = '';
      child.stdout.on('data', (chunk) => { stdout += chunk; });
      child.stderr.on('data', (chunk) => { stderr += chunk; });
      child.once('error', reject);
      child.once('close', (status) => resolve({ status, stdout, stderr }));
    });
  }
  return { directory, workspace, env, cache, git, remote, cli, install, concurrent };
}
