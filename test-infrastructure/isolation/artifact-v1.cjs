'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const p = require('./contract-v1.cjs');
module.exports = function verifyArtifact(root, c, expectedOrigin) {
  const base = fs.realpathSync(root);
  const m = JSON.parse(fs.readFileSync(path.join(base, 'taskrite-release.json'), 'utf8'));
  if (
    m.artifactKind !== 'isolated-test' ||
    m.contractVersion !== p.VERSION ||
    m.runId !== c.runId ||
    m.contractSha256 !== p.digest(c) ||
    m.apiOrigin !== p.origin(expectedOrigin)
  )
    p.reject('STALE_OR_WRONG_ARTIFACT');
  if (!m.hashes || !Object.keys(m.hashes).length) p.reject('ARTIFACT_HASHES_REQUIRED');
  for (const [name, hash] of Object.entries(m.hashes)) {
    if (path.isAbsolute(name) || name.split(/[\\/]/).includes('..')) p.reject('ARTIFACT_PATH_ESCAPE');
    const full = fs.realpathSync(path.join(base, name));
    if (!full.startsWith(base + path.sep)) p.reject('ARTIFACT_PATH_ESCAPE');
    if (crypto.createHash('sha256').update(fs.readFileSync(full)).digest('hex') !== hash)
      p.reject('ARTIFACT_HASH_MISMATCH');
  }
  return m;
};
