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
  // The READMEs and notes are checked against the newest declared row, so a row added without a boot
  // and a boot without a row both land here as the same disagreement.
  const declared = Object.keys(data.manifest.dsh.compatibility.dshReleases).at(-1);
  assert.equal(declared, data.host.dsh, 'the newest declared DSH release must be the one scripts/host-runtime.mjs was verified on');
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
