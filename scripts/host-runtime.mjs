/**
 * The exact DeepSeek Harness runtime this release was verified against: the DSH release, and the
 * React, Cordis and schemastery versions that release puts in front of a client plugin and into the
 * Host process. `npm run pack:check` refuses a manifest whose peers or devDependencies cannot admit
 * these versions, so a published plugin never claims a runtime its tests never loaded. Move these
 * values — and the matching `dshReleases` row, CHANGELOG entry and both READMEs — when the running
 * installation upgrades.
 */
export const VERIFIED_HOST_RUNTIME = Object.freeze({
  dsh: '0.4.0-alpha.1',
  react: '19.3.1',
  cordis: '4.2.2-alpha.3',
  schemastery: '3.20.2-alpha.3',
});