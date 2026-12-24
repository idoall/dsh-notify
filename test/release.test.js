import test from 'node:test';
import assert from 'node:assert/strict';
import { admits, admitsRelease, checkReleaseMetadata } from '../scripts/release-check.mjs';

const HOST = Object.freeze({ dsh: '0.2.2-alpha.3', react: '19.3.1', cordis: '4.2.0-alpha.2', schemastery: '3.20.0-alpha.2' });

function fixture() {
  const version = '0.4.12';
  const host = { ...HOST };
  const range = '>=0.1.7-rc.1 <0.4.0';
  const manifest = {
    version,
    peerDependencies: {
      '@deepseek-ai/dsh-jobs': range,
      react: '^18.2.0 || ^19.3.1',
      '@deepseek-ai/cordis': '^4.0.4 || ^4.2.0-alpha.2',
      '@deepseek-ai/schemastery': '^3.18.4 || ^3.20.0-alpha.2',
    },
    devDependencies: { react: '^19.3.1', 'react-dom': '^19.3.1', '@deepseek-ai/cordis': '^4.0.4', '@deepseek-ai/schemastery': '^3.18.4' },
    dsh: { engines: { dsh: range }, compatibility: { dshReleases: { '0.2.2-alpha.2': 'compatible', [host.dsh]: 'compatible' } } },
  };
  // The compatibility claim is the range: both READMEs state it on the current-release line, in the
  // newest table row and in the Quick start, and the boot-verified runtime is named separately.
  const readme = [
    'badge/DSH-0.2.2--alpha.3-',
    `Current release: **\`${version}\`** supports **\`${range}\`**`,
    `| **\`${version}\`** | \`${range}\` | \`${host.dsh}\` |`,
    `git tag v${version}`,
    `git push origin v${version}`,
    range,
    `- Supported DeepSeek Harness: \`${range}\``,
    `- Verified DeepSeek Harness version: \`${host.dsh}\``,
  ].join('\n');
  const readmeZh = [
    'badge/DSH-0.2.2--alpha.3-',
    `当前发布：**\`${version}\`** 声明支持 **\`${range}\`**`,
    `| **\`${version}\`** | \`${range}\` | \`${host.dsh}\` |`,
    `git tag v${version}`,
    `git push origin v${version}`,
    range,
    `- 支持的 DeepSeek Harness：\`${range}\``,
    `- 已验证的 DeepSeek Harness：\`${host.dsh}\``,
  ].join('\n');
  return {
    host,
    manifest,
    lock: { version, packages: { '': { version, peerDependencies: { ...manifest.peerDependencies }, devDependencies: { ...manifest.devDependencies } } } },
    readmes: { 'README.md': readme, 'README.zh.md': readmeZh },
    changelog: `# Changelog\n\n## [${version}] - 2026-11-03\n`,
    notes: ['cn', 'en'].map(lang => `<h3 id="${lang}-v0412">DSH Notify ${version}</h3>\n\`${host.dsh}\` / \`${range}\`\ndsh plugin --profile web add @idoall/dsh-notify@${version}`).join('\n'),
  };
}

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

test('release gate accepts aligned bilingual documents and lockfile', () => {
  assert.doesNotThrow(() => checkReleaseMetadata(fixture()));
});

test('runtime admission follows semver, including prerelease branches', () => {
  assert.equal(admits('^18.2.0 || ^19.3.1', '19.3.1'), true);
  assert.equal(admits('^19.3.1', '20.0.0'), false);
  assert.equal(admits('^19.3.1', '19.2.9'), false);
  assert.equal(admits('^4.0.4', '4.2.0-alpha.2'), false, 'a prerelease needs a prerelease branch at the same version tuple');
  assert.equal(admits('^4.0.4 || ^4.2.0-alpha.2', '4.2.0-alpha.2'), true);
  assert.equal(admits('^19.3.1 || ^19.4.0-alpha.1', '19.4.0-alpha.1'), true);
  assert.equal(admits('^19.3.1', '19.4.0-alpha.1'), false);
  assert.equal(admits('^3.18.4 || ^3.20.0-alpha.2', '3.20.0-alpha.3'), true, 'a prerelease branch admits a later prerelease of the same version tuple');
  assert.equal(admits('^3.20.0-alpha.2', '3.20.1-alpha.1'), false, 'a later patch needs its own prerelease branch');
  assert.throws(() => admits('>=19', '19.3.1'), /runtime range/);
});

test('dsh requirement admission follows the host prerelease rule', () => {
  // DSH evaluates engines.dsh with semver.satisfies(..., { includePrerelease: true }), so a prerelease of
  // the ceiling is admitted while the ceiling itself is not. The gate has to agree with the host, or a
  // published release could be one the host refuses to load.
  const range = '>=0.1.7-rc.1 <0.3.0';
  assert.equal(admitsRelease(range, '0.1.7-rc.1'), true, 'the floor itself is admitted');
  assert.equal(admitsRelease(range, '0.1.7'), true, 'the release the floor prereleases is admitted');
  assert.equal(admitsRelease(range, '0.1.6'), false, 'below the floor');
  assert.equal(admitsRelease(range, '0.2.3-alpha.4'), true);
  assert.equal(admitsRelease(range, '0.3.0-alpha.1'), true, 'a prerelease of the ceiling is admitted');
  assert.equal(admitsRelease(range, '0.3.0-rc.10'), true, 'and every prerelease of it');
  assert.equal(admitsRelease(range, '0.3.0'), false, 'the ceiling itself is not');
  assert.equal(admitsRelease(range, '0.3.1-alpha.1'), false, 'nor a later patch');
  assert.equal(admitsRelease(range, '0.4.0'), false);
  assert.equal(admitsRelease(range, '0.3.0-alpha.9'), true, 'numeric prerelease identifiers rank by value');
  assert.equal(admitsRelease(range, '0.2.9-alpha.10'), true);
  assert.throws(() => admitsRelease('^0.2.0', '0.2.3'), /requirement/);
});

test('release gate requires peers that admit the verified host runtime', () => {
  for (const [name, stale] of [['react', '^18.2.0'], ['@deepseek-ai/cordis', '^4.0.4'], ['@deepseek-ai/schemastery', '^3.18.4']]) {
    const data = fixture();
    data.manifest.peerDependencies[name] = stale;
    data.lock.packages[''].peerDependencies[name] = stale;
    assert.throws(() => checkReleaseMetadata(data), new RegExp(escape(name)), `${name} ${stale} cannot admit the host`);
  }
});

test('release gate requires dev dependencies on the verified host runtime', () => {
  for (const [name, stale] of [['react', '^18.3.1'], ['react-dom', '^18.3.1']]) {
    const data = fixture();
    data.manifest.devDependencies[name] = stale;
    data.lock.packages[''].devDependencies[name] = stale;
    assert.throws(() => checkReleaseMetadata(data), new RegExp(escape(name)), `${name} ${stale} cannot test the host runtime`);
  }
});

test('release gate requires the verified host release in dshReleases', () => {
  const data = fixture();
  delete data.manifest.dsh.compatibility.dshReleases[data.host.dsh];
  assert.throws(() => checkReleaseMetadata(data), /verified host|dshReleases/);
});

test('release gate ties the compatibility claim to the range, not to the newest DSH release', () => {
  // The range is the claim: a DSH release the range admits loads without a plugin release, so a newer
  // boot-verified row must not force the plugin version, the READMEs or the verified runtime forward.
  const data = fixture();
  data.manifest.dsh.compatibility.dshReleases['0.4.0-alpha.1'] = 'compatible';
  data.manifest.dsh.compatibility.dshReleases['0.4.0-rc.1'] = 'compatible';
  assert.doesNotThrow(() => checkReleaseMetadata(data));
});

test('release gate requires the declared range to admit the verified host runtime', () => {
  const data = fixture();
  data.manifest.dsh.engines.dsh = '>=0.2.3 <0.4.0';
  assert.throws(() => checkReleaseMetadata(data), /dsh\.engines\.dsh|verified host/);
});

test('release gate rejects a boot-verified row outside the declared range', () => {
  const data = fixture();
  data.manifest.dsh.compatibility.dshReleases['0.4.0'] = 'compatible';
  assert.throws(() => checkReleaseMetadata(data), /does not admit/);
});

test('release gate rejects a row declared as anything but compatible', () => {
  const data = fixture();
  data.manifest.dsh.compatibility.dshReleases['0.2.2-alpha.3'] = 'partial';
  assert.throws(() => checkReleaseMetadata(data), /compatible/);
});

test('release gate rejects stale lockfile versions and DSH peer ranges', () => {
  for (const mutate of [f => { f.lock.version = '0.4.11'; }, f => { f.lock.packages[''].version = '0.4.11'; }, f => { f.lock.packages[''].peerDependencies['@deepseek-ai/dsh-jobs'] = '>=0.1.7-rc.1 <0.2.0'; }]) {
    const data = fixture(); mutate(data); assert.throws(() => checkReleaseMetadata(data), /lockfile/);
  }
});

test('release gate checks both README versions, badges, tables and commands', () => {
  for (const name of ['README.md', 'README.zh.md']) {
    for (const old of ['badge/DSH-0.2.2--alpha.3-', '**`0.4.12`**', '| **`0.4.12`**', 'git tag v0.4.12', 'git push origin v0.4.12']) {
      const data = fixture(); data.readmes[name] = data.readmes[name].replace(old, 'stale');
      assert.throws(() => checkReleaseMetadata(data), new RegExp(name.replaceAll('.', '\\.')));
    }
  }
});

test('release gate checks the range in the current release line, the table row and the Quick start', () => {
  const stale = '>=0.1.7-rc.1 <0.3.1';
  for (const name of ['README.md', 'README.zh.md']) {
    for (const line of [/^Current release:.*$|^当前发布：.*$/m, /^\| \*\*`0\.4\.12`\*\* \|.*$/m, /^- (?:Supported DeepSeek Harness|支持的 DeepSeek Harness)[:：].*$/m]) {
      const data = fixture();
      const before = data.readmes[name];
      data.readmes[name] = before.replace(line, (match) => match.replace('>=0.1.7-rc.1 <0.4.0', stale));
      assert.notEqual(data.readmes[name], before, `${name}: the line under test must exist`);
      assert.throws(() => checkReleaseMetadata(data), new RegExp(name.replaceAll('.', '\\.')), `${name}: a stale range must be refused`);
    }
  }
});

test('release gate rejects a Quick start line naming an older verified host', () => {
  for (const name of ['README.md', 'README.zh.md']) {
    const data = fixture();
    data.readmes[name] = data.readmes[name].replace(/^(- (?:Verified DeepSeek Harness version:|已验证的 DeepSeek Harness：).*)`[^`]+`$/m, '$1`0.2.2-alpha.2`');
    assert.throws(() => checkReleaseMetadata(data), new RegExp(name.replaceAll('.', '\\.')), `${name}: the Quick start verified host must name the verified release`);
  }
});

test('release gate rejects mismatched changelog and bilingual release notes', () => {
  const changelog = fixture(); changelog.changelog = changelog.changelog.replace('[0.4.12]', '[0.4.11]');
  assert.throws(() => checkReleaseMetadata(changelog), /changelog/);
  for (const old of ['cn-v0412', 'en-v0412', '@idoall/dsh-notify@0.4.12']) {
    const data = fixture(); data.notes = data.notes.replace(old, 'stale'); assert.throws(() => checkReleaseMetadata(data), /release/);
  }
});
