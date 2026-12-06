/**
 * The exact DeepSeek Harness runtime this release was verified against: the DSH release, and the
 * React, Cordis and schemastery versions that release puts in front of a client plugin and into the
 * Host process. `npm run pack:check` refuses a manifest whose peers or devDependencies cannot admit
 * these versions, so a published plugin never claims a runtime its tests never loaded. Move these
 * values — and the matching `dshReleases` row, CHANGELOG entry and both READMEs — when the running
 * installation upgrades.
 */
export const VERIFIED_HOST_RUNTIME = Object.freeze({
  dsh: '0.2.3-alpha.4',
  react: '19.3.1',
  cordis: '4.2.0-alpha.3',
  schemastery: '3.20.0-alpha.3',
});
