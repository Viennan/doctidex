export type PackageManifest = {
  name?: string;
  version?: string;
};

export type PackageLockfile = {
  name?: string;
  version?: string;
  packages?: Record<string, PackageManifest | undefined>;
};

export type ReleaseMetadata = {
  version: string;
  tag: string;
  distTag: string;
  prerelease: boolean;
};

const packageName = '@wh3r0/doctidex';

function fail(message: string): never {
  throw new Error(message);
}

export function releaseMetadata(version: string, manifest: PackageManifest, lockfile: PackageLockfile): ReleaseMetadata {
  const match = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?(?:\+([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?$/.exec(version);
  if (!match || match[0] !== version) fail(`Invalid release version ${version}. Use a valid SemVer version.`);

  const prereleaseIdentifier = match[4];
  if (prereleaseIdentifier) {
    for (const identifier of prereleaseIdentifier.split('.')) {
      if (/^\d+$/.test(identifier) && identifier.length > 1 && identifier.startsWith('0')) {
        fail(`Invalid numeric pre-release identifier ${identifier}.`);
      }
    }
  }

  const lockedRoot = lockfile.packages?.[''];
  if (manifest.name !== packageName || lockfile.name !== packageName || lockedRoot?.name !== packageName) {
    fail(`package.json and package-lock.json must identify ${packageName}.`);
  }
  if (manifest.version !== version || lockfile.version !== version || lockedRoot.version !== version) {
    fail(`Release version ${version} must match package.json and package-lock.json.`);
  }

  const prerelease = Boolean(prereleaseIdentifier);
  const distTag = prerelease ? prereleaseIdentifier.split('.')[0] : 'latest';
  if (prerelease && !/^[A-Za-z][0-9A-Za-z-]*$/.test(distTag)) {
    fail(`Pre-release identifier ${distTag} cannot be used as an npm distribution tag.`);
  }
  return { version, tag: `v${version}`, distTag, prerelease };
}
