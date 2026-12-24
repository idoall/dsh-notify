import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { admitsRelease, checkReleaseMetadata } from '../scripts/release-check.mjs';
import { VERIFIED_HOST_RUNTIME } from '../scripts/host-runtime.mjs';

/**
 * `npm run pack:check` is the only gate that reads this repository's real release documents, so
 * `npm test` alone could go green with a half-finished release: a bumped `scripts/host-runtime.mjs`
 * and a manifest still naming the previous host, or a CHANGELOG entry that moved while both READMEs
 * stayed behind. These run the same checker over the files actually committed, so the ordinary test
 * command catches the half-state too.
 */
const readJson = async (path) => JSON.parse(await readFile(new URL(`../${path}`, import.meta.url), 'utf8'));
const readText = (path) => readFile(new URL(`../${path}`, import.meta.url), 'utf8');

async function repository() {
  const manifest = await readJson('package.json');
  return {
    manifest,
    lock: await readJson('package-lock.json'),
    readmes: Object.fromEntries(await Promise.all(['README.md', 'README.zh.md'].map(async (name) => [name, await readText(name)]))),
    changelog: await readText('CHANGELOG.md'),
    notes: await readText(`release-notes/v${manifest.version}.md`),
    host: VERIFIED_HOST_RUNTIME,
  };
}

test('this repository releases the metadata it actually verified', async () => {
  const data = await repository();
  assert.doesNotThrow(() => checkReleaseMetadata(data), 'package.json, the lockfile, both READMEs, the CHANGELOG and the release notes must agree');
  const range = data.manifest.dsh.engines.dsh;
  assert.ok(admitsRelease(range, data.host.dsh), `the declared range ${range} must admit the boot-verified host ${data.host.dsh}`);
});

test('this repository supports every DSH release below 0.4.0 by range, not by a new row per RC', async () => {
  const { manifest } = await repository();
  const range = manifest.dsh.engines.dsh;
  assert.equal(range, '>=0.1.7-rc.1 <0.4.0', 'the declared range is the compatibility claim');
  // DSH judges the range with includePrerelease, so every 0.3.x release and every 0.4.0 prerelease —
  // alpha, beta, rc — fall below 0.4.0 and load without another plugin release.
  for (const release of ['0.1.7-rc.1', '0.1.7', '0.2.0-rc.1', '0.2.3-alpha.4', '0.3.0-alpha.1', '0.3.0-rc.2', '0.3.0-rc.4', '0.3.0-rc.5', '0.3.0-rc.99', '0.3.0', '0.3.1', '0.4.0-alpha.1', '0.4.0-alpha.99', '0.4.0-rc.1']) {
    assert.ok(admitsRelease(range, release), `${release} is below 0.4.0 and must load without a plugin release`);
  }
  for (const release of ['0.4.0', '0.4.1', '0.5.0']) {
    assert.equal(admitsRelease(range, release), false, `${release} is outside the declared range`);
  }
});

test('this repository declares only DSH releases its own requirement admits', async () => {
  const { manifest } = await repository();
  const range = manifest.dsh.engines.dsh;
  assert.match(range, /^>=\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)? <\d+\.\d+\.\d+$/, 'dsh.engines.dsh is a ">=<floor> <<ceiling>" requirement');
  for (const [release, verdict] of Object.entries(manifest.dsh.compatibility.dshReleases)) {
    assert.equal(verdict, 'compatible', `${release} is declared ${JSON.stringify(verdict)}; only a verified release belongs in the list`);
    assert.ok(admitsRelease(range, release), `${release} is declared compatible but ${range} does not admit it`);
  }
  for (const [name, range_] of Object.entries(manifest.peerDependencies ?? {})) {
    if (/^@deepseek-ai\/dsh(?:-|$)/.test(name)) assert.equal(range_, range, `${name} repeats the DSH requirement, so it must equal dsh.engines.dsh`);
  }
});
