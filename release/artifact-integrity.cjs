'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
function verifyIntegrity(directory, expected) {
  const root = path.resolve(directory);
  const read = relative => {
    const full = path.resolve(root, relative);
    assert.ok(full.startsWith(root + path.sep), 'Invalid artifact path.');
    assert.ok(fs.statSync(full).isFile(), `Missing artifact file: ${relative}`);
    return fs.readFileSync(full);
  };
  const release = JSON.parse(read('taskrite-release.json'));
  assert.equal(release.bundler, 'vite');
  assert.equal(release.apiUrl, expected.apiUrl);
  assert.equal(release.deploymentMode, expected.deploymentMode);
  for (const required of ['index.html', 'web.config', 'vite-manifest.json'])
    assert.ok(release.hashes[required], `Missing integrity entry: ${required}`);
  for (const [relative, hash] of Object.entries(release.hashes)) {
    assert.equal(
      crypto.createHash('sha256').update(read(relative)).digest('hex'),
      hash,
      `Artifact changed: ${relative}`,
    );
  }
  function walk(directory) {
    for (const item of fs.readdirSync(directory, { withFileTypes: true })) {
      const full = path.join(directory, item.name);
      if (item.isDirectory()) walk(full);
      else {
        const relative = path.relative(root, full).replace(/\\/g, '/');
        assert.ok(!relative.endsWith('.map'), 'Public source maps forbidden.');
        if (!['taskrite-release.json', 'taskrite-release-acceptance.json'].includes(relative))
          assert.ok(release.hashes[relative], `Untracked artifact file: ${relative}`);
      }
    }
  }
  walk(root);
  const normalize = text => text.replace(/\r\n/g, '\n');
  assert.equal(
    normalize(read('web.config').toString()),
    normalize(fs.readFileSync(path.join(__dirname, '../public/web.config'), 'utf8')),
  );
  const manifest = JSON.parse(read('vite-manifest.json'));
  assert.ok(
    Object.values(manifest).some(chunk => chunk.isEntry),
    'Vite entry missing.',
  );
  for (const chunk of Object.values(manifest)) {
    for (const file of [chunk.file, ...(chunk.css || []), ...(chunk.assets || [])]) {
      assert.ok(release.hashes[file], `Unverified Vite asset: ${file}`);
      read(file);
      if (/\.(js|css)$/.test(file))
        assert.match(
          file,
          /^static\/(js|css)\/[^/]+\.[a-f0-9]{8,}\.(js|css)$/,
          'Asset incompatible with IIS cache policy.',
        );
    }
    for (const key of [...(chunk.imports || []), ...(chunk.dynamicImports || [])])
      assert.ok(manifest[key], `Missing Vite chunk: ${key}`);
  }
  const html = read('index.html').toString();
  assert.ok(!/%(PUBLIC_URL|REACT_APP_\w+|VITE_\w+)%/.test(html), 'Unresolved HTML environment.');
  for (const match of html.matchAll(/(?:src|href)="(\/[^"?#]+)(?:[?#][^"]*)?"/g)) read(match[1].slice(1));
  if (release.hashes['manifest.json']) {
    for (const icon of JSON.parse(read('manifest.json')).icons || []) read(icon.src.replace(/^\//, ''));
  }
  for (const relative of Object.keys(release.hashes).filter(file => file.endsWith('.css'))) {
    for (const match of read(relative)
      .toString()
      .matchAll(/url\(\s*["']?([^\s)"']+)/g)) {
      const url = match[1];
      if (/^(data:|https?:|\/\/|#)/.test(url)) continue;
      const file = decodeURIComponent(url.split(/[?#]/)[0]);
      read(file.startsWith('/') ? file.slice(1) : path.posix.join(path.posix.dirname(relative), file));
    }
  }
  return { files: Object.keys(release.hashes).length, chunks: Object.keys(manifest).length };
}
if (require.main === module) {
  try {
    const expected = require('./config.cjs').resolveReleaseConfig(process.cwd());
    console.log(JSON.stringify(verifyIntegrity(process.argv[2] || process.env.BUILD_PATH || 'build', expected)));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
module.exports = { verifyIntegrity };
