import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { releaseMetadata, type PackageLockfile, type PackageManifest } from './release-metadata.ts';

const projectRoot = resolve(fileURLToPath(new URL('..', import.meta.url)));

try {
  const [tag, releasePrerelease] = process.argv.slice(2);
  if (!tag || !['true', 'false'].includes(releasePrerelease)) {
    throw new Error('Usage: node scripts/verify-release.ts <tag> <true|false>');
  }
  if (!tag.startsWith('v')) throw new Error('Release tag must start with v.');

  const manifest = JSON.parse(readFileSync(resolve(projectRoot, 'package.json'), 'utf8')) as PackageManifest;
  const lockfile = JSON.parse(readFileSync(resolve(projectRoot, 'package-lock.json'), 'utf8')) as PackageLockfile;
  const release = releaseMetadata(tag.slice(1), manifest, lockfile);
  if (release.tag !== tag) throw new Error('Release tag and package version do not match.');
  if (release.prerelease !== (releasePrerelease === 'true')) {
    throw new Error('GitHub Release pre-release status does not match the package version.');
  }

  process.stdout.write(`version=${release.version}\ndist_tag=${release.distTag}\n`);
} catch (error) {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
}
