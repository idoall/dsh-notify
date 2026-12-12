import assert from 'node:assert/strict';
import { compareVersions, parseVersion } from '../src/update.js';

/**
 * Whether a `>=<floor> <ceiling>` DSH requirement admits `version`.
 *
 * DSH judges `engines.dsh` with `semver.satisfies(..., { includePrerelease: true })`, so a prerelease of
 * the ceiling counts as below it: `0.3.0-alpha.1` satisfies `>=0.1.7-rc.1 <0.3.0`, while `0.3.0` itself
 * does not. Ranking with this repository's own semver helpers keeps the gate and the host agreeing — a
 * hand-rolled comparator that treated any prerelease as `alpha.9 < alpha.10` by string would not.
 *
 * @param range - the manifest's `dsh.engines.dsh`, and the value every `@deepseek-ai/dsh-*` peer repeats.
 * @param version - a release named in `dsh.compatibility.dshReleases`.
 * @returns whether the host requirement admits that release.
 */
export function admitsRelease(range, version) {
  const match = /^>=(\S+) <(\S+)$/.exec(String(range).trim());
  if (match === null) throw new Error(`unsupported dsh requirement ${JSON.stringify(range)}`);
  const [, floor, ceiling] = match;
  if (parseVersion(version) === undefined) throw new Error(`not a semantic version: ${JSON.stringify(version)}`);
  if (parseVersion(floor) === undefined || parseVersion(ceiling) === undefined) throw new Error(`unsupported dsh requirement ${JSON.stringify(range)}`);
  return compareVersions(version, floor) >= 0 && compareVersions(version, ceiling) < 0;
}

/**
 * Whether a caret alternative such as `^4.0.4` or `^4.2.0-alpha.2` admits `version`. A prerelease
 * only satisfies the branch that names a prerelease of the same major.minor.patch, which is how npm
 * resolves a peer: `^4.0.4` never admits `4.2.0-alpha.2`, while `^4.0.4 || ^4.2.0-alpha.2` does.
 */
export function admits(range, version) {
  const target = parseVersion(version);
  if (target === undefined) throw new Error(`not a semantic version: ${JSON.stringify(version)}`);
  return String(range).split('||').some((alternative) => {
    const match = alternative.trim().match(/^\^(\S+)$/);
    const base = match === null ? undefined : parseVersion(match[1]);
    if (base === undefined) throw new Error(`unsupported runtime range ${JSON.stringify(range)}`);
    if (compareVersions(version, match[1]) < 0) return false;
    if (target.prerelease.length > 0) {
      if (base.prerelease.length === 0) return false;
      if (base.major !== target.major || base.minor !== target.minor || base.patch !== target.patch) return false;
    }
    const ceiling = base.major > 0
      ? `${base.major + 1}.0.0-0`
      : base.minor > 0 ? `${base.major}.${base.minor + 1}.0-0` : `${base.major}.${base.minor}.${base.patch + 1}-0`;
    return compareVersions(version, ceiling) < 0;
  });
}

/** The peers a client plugin binds at runtime, and the host value each one must admit. */
const RUNTIME_PEERS = Object.freeze([['react', 'react'], ['@deepseek-ai/cordis', 'cordis'], ['@deepseek-ai/schemastery', 'schemastery']]);
/**
 * The client runtime this repository tests with. It must admit the React the page actually hands the
 * bundle. Cordis and schemastery keep their floor as devDependencies: npm cannot resolve the host's
 * `4.2.0-alpha.2` / `3.20.0-alpha.2` next to the `0.1.7` peer tree this repository also supports, so
 * the exact running versions are proven by `npm run host:smoke` against an installed DSH instead.
 */
const RUNTIME_DEV_PEERS = Object.freeze([['react', 'react'], ['react-dom', 'react']]);

/** Whether the manifest can actually run on, and test against, the named host runtime. */
export function checkHostRuntime({ manifest, host }) {
  for (const [name, key] of RUNTIME_PEERS) {
    const range = manifest.peerDependencies?.[name];
    assert.equal(typeof range, 'string', `peer ${name} must declare the ${key} runtime`);
    assert.ok(admits(range, host[key]), `peer ${name} ${range} does not admit the verified host ${key} ${host[key]}`);
  }
  for (const [name, key] of RUNTIME_DEV_PEERS) {
    const range = manifest.devDependencies?.[name];
    assert.equal(typeof range, 'string', `devDependency ${name} must test against the verified host ${key} runtime`);
    assert.ok(admits(range, host[key]), `devDependency ${name} ${range} does not admit the verified host ${key} ${host[key]}`);
  }
}

/** Keep release metadata aligned without mistaking historical rows for current claims. */
export function checkReleaseMetadata({ manifest, lock, readmes, changelog, notes, host }) {
  const version = manifest.version;
  assert.ok(host !== null && typeof host === 'object', 'release metadata must name the verified host runtime');
  assert.equal(manifest.dsh?.compatibility?.dshReleases?.[host.dsh], 'compatible', `dsh.compatibility.dshReleases must name the verified host ${host.dsh}`);
  checkHostRuntime({ manifest, host });
  const releases = Object.keys(manifest.dsh.compatibility.dshReleases);
  const latestHost = releases.sort(compareVersions).at(-1);
  // Both READMEs and the release notes are checked against the newest declared row, while the host smoke
  // run only proves that the release it booted is declared. Neither direction notices a row added ahead
  // of the booted one, so a release could be documented without ever having started. A row is earned by
  // booting, which makes the newest declared release and the verified runtime the same release.
  assert.equal(latestHost, host.dsh, `dsh.compatibility.dshReleases names ${latestHost} as the newest verified release but scripts/host-runtime.mjs was verified on ${host.dsh}`);
  const range = manifest.dsh.engines.dsh;
  assert.equal(lock.version, version, 'lockfile version must match package.json');
  assert.equal(lock.packages[''].version, version, 'lockfile root version must match package.json');
  assert.deepEqual(lock.packages[''].peerDependencies, manifest.peerDependencies, 'lockfile peers must match package.json');
  assert.deepEqual(lock.packages[''].devDependencies, manifest.devDependencies, 'lockfile devDependencies must match package.json');
  for (const [name, text] of Object.entries(readmes)) {
    assert.ok(text.includes(`badge/DSH-${latestHost.replaceAll('-', '--')}-`), `${name}: stale DSH badge`);
    const current = text.split('\n').find(line => /^(Current release:|当前发布：)/.test(line));
    assert.ok(current?.includes(`**\`${version}\`**`) && current.includes(`**\`${latestHost}\`**`), `${name}: stale current release`);
    const newestRow = text.split('\n').find(line => /^\| \*\*`\d/.test(line));
    assert.ok(newestRow?.startsWith(`| **\`${version}\`** | \`${latestHost}\``), `${name}: stale compatibility table`);
    // The Quick start section names the release a reader should install against, so it has to move with
    // the newest verified row; a stale line here sends a reader to an older host.
    const verifiedLine = text.split('\n').find(line => /^- (?:Verified DeepSeek Harness version:|已验证的 DeepSeek Harness：)/.test(line));
    assert.ok(verifiedLine?.includes(`\`${latestHost}\``), `${name}: stale Quick start verified DSH version`);
    assert.ok(text.includes(`git tag v${version}\n`) && text.includes(`git push origin v${version}\n`), `${name}: stale release commands`);
    assert.ok(text.includes(range), `${name}: missing DSH requirement`);
  }
  assert.ok(changelog.startsWith('# Changelog\n'), 'missing changelog heading');
  assert.equal(/^## \[([^\]]+)\]/m.exec(changelog)?.[1], version, 'newest changelog entry must match release');
  for (const language of ['cn', 'en']) {
    assert.ok(notes.includes(`id="${language}-v${version.replaceAll('.', '')}">DSH Notify ${version}</h3>`), `missing ${language} release heading`);
  }
  assert.equal(notes.split(`dsh plugin --profile web add @idoall/dsh-notify@${version}`).length - 1, 2, 'both release upgrade commands must match');
  assert.ok(notes.includes(`\`${latestHost}\``) && notes.includes(`\`${range}\``), 'release notes must name supported DSH version and range');
}
