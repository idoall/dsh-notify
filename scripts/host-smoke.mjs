#!/usr/bin/env node
/**
 * Boot the built plugin against an installed DeepSeek Harness, using that installation's own Cordis,
 * schemastery and compatibility evaluator. This is the half `npm run verify` cannot prove: npm cannot
 * resolve the host's Cordis/schemastery prereleases next to the `0.1.7` peer tree this repository also
 * supports, so the exact running versions are checked here instead.
 *
 * Usage: npm run host:smoke -- /path/to/node_modules/@deepseek-ai/dsh
 *
 * The script copies `dist/` into a temporary tree whose `node_modules` point at the installation, so
 * the Host half imports the same schemastery the host runs. It reports the compatibility verdict, the
 * registered routes, four live route answers and the disposal result, and exits non-zero on a miss.
 */
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { cp, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const target = resolve(process.argv[2] ?? process.env.DSH_INSTALL ?? '');
if (process.argv[2] === undefined && process.env.DSH_INSTALL === undefined) throw new Error('usage: npm run host:smoke -- /path/to/@deepseek-ai/dsh');
const dshDir = join(target, 'node_modules/@deepseek-ai');
const entry = (dir) => readFile(join(dir, 'package.json'), 'utf8').then((text) => pathToFileURL(join(dir, JSON.parse(text).main ?? 'lib/index.js')).href);

const dsh = JSON.parse(await readFile(join(target, 'package.json'), 'utf8'));
assert.equal(dsh.name, '@deepseek-ai/dsh', `${target} is not a DeepSeek Harness installation`);
for (const name of ['cordis', 'schemastery', 'dsh-app-boot']) assert.ok(existsSync(join(dshDir, name)), `${target} is missing ${name}`);
assert.ok(existsSync('dist/index.js'), 'build the plugin first: npm run build');

const sandbox = await mkdtemp(join(tmpdir(), 'dsh-notify-smoke-'));
try {
  const modules = join(sandbox, 'node_modules/@deepseek-ai');
  await mkdir(modules, { recursive: true });
  await cp('dist', join(sandbox, 'dist'), { recursive: true });
  await cp('package.json', join(sandbox, 'package.json'));
  await cp('cordis.patch.yml', join(sandbox, 'cordis.patch.yml'));
  for (const name of ['cordis', 'schemastery']) await symlink(join(dshDir, name), join(modules, name), 'dir');

  const { Context } = await import(await entry(join(modules, 'cordis')));
  const { evaluatePluginCompatibility } = await import(await entry(join(dshDir, 'dsh-app-boot')));
  const manifest = JSON.parse(await readFile(join(sandbox, 'package.json'), 'utf8'));
  const notify = await import(pathToFileURL(join(sandbox, 'dist/index.js')).href);

  const verdict = evaluatePluginCompatibility(manifest);
  assert.equal(verdict, undefined, `host ${dsh.version} rejects this plugin: ${JSON.stringify(verdict)}`);
  // `dshReleases` is boot-tested evidence, not the compatibility boundary: the range admits every DSH
  // release below its ceiling without a plugin release, and a row is earned only by booting it. A
  // release this smoke run booted but the manifest does not name would leave the evidence behind.
  assert.equal(manifest.dsh.compatibility.dshReleases[dsh.version], 'compatible', `host dsh ${dsh.version} booted but dsh.compatibility.dshReleases does not name it`);
  console.log(`host dsh ${dsh.version}: compatibility accepted and declared`);

  const routes = new Map();
  const webServer = { register(route) { const key = `${route.kind}:${route.path}`; if (routes.has(key)) throw new Error(`duplicate ${key}`); routes.set(key, route); return () => routes.delete(key); } };
  // DSH 0.2.3-alpha.1+ no longer exposes Connection.requestRejection; the plugin must not need it.
  const connection = {};
  const jobs = { events: { subscribe() { return () => {}; } } };
  const context = new Context();
  context.provide('webServer', webServer);
  context.provide('connection', connection);
  context.provide('jobs', jobs);
  const fiber = context.plugin(notify, { dataDir: join(sandbox, 'data'), completionGraceMs: 0 });
  await fiber;
  assert.equal(fiber.state, 2, 'the Host half must stay active');

  const expected = ['/plugins/dsh-notify/pull', '/plugins/dsh-notify/config', '/plugins/dsh-notify/sounds', '/plugins/dsh-notify/sounds/delete', '/plugins/dsh-notify/sound', '/plugins/dsh-notify/health', '/plugins/dsh-notify/update'];
  assert.deepEqual([...routes.keys()].sort(), expected.map((path) => `exact:${path}`).sort(), 'every route must register once');
  for (const [key, route] of routes) assert.equal(route.auth, 'required', `${key} must require authentication`);

  const request = ({ method = 'GET', url = '/', headers = {} } = {}) => ({ method, url, headers, resume() {}, async *[Symbol.asyncIterator]() {} });
  const response = () => ({ statusCode: 0, headers: {}, body: '', setHeader(name, value) { this.headers[name.toLowerCase()] = value; }, end(value = '') { this.body += Buffer.isBuffer(value) ? value.toString('utf8') : String(value); } });
  const headers = { origin: `http://127.0.0.1:3080`, host: '127.0.0.1:3080', cookie: 'sid=one', 'content-type': 'application/json' };
  for (const path of ['/plugins/dsh-notify/health', '/plugins/dsh-notify/config', '/plugins/dsh-notify/sounds', '/plugins/dsh-notify/update']) {
    const res = response();
    await routes.get(`exact:${path}`).handler(request({ url: path, headers }), res, { id: 'peer' });
    assert.equal(res.statusCode, 200, `${path} answered ${res.statusCode}`);
    const body = JSON.parse(res.body);
    console.log(`  ${path} -> 200 ${JSON.stringify(body).slice(0, 100)}`);
  }

  await fiber.dispose();
  assert.equal(fiber.state, 4, 'disposal must return the fiber to inactive');
  assert.equal(routes.size, 0, 'disposal must remove every route');
  console.log(`host dsh ${dsh.version}: ${expected.length} authenticated routes answered, disposal clean`);
} finally {
  await rm(sandbox, { recursive: true, force: true });
}
