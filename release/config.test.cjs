const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { resolveReleaseConfig } = require('./config.cjs');

test('production build preflight needs no other checkouts or network access', () => {
  const vm = require('node:vm');
  const root = path.resolve(__dirname, '..');
  const fixtureProcess = { argv: ['node', 'release/build.cjs', '--check'], cwd: () => root, env: {}, exitCode: 0 };
  const output = [];
  const errors = [];
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'build.cjs'), 'utf8'), {
    process: fixtureProcess,
    console: { log: value => output.push(value), error: value => errors.push(value) },
    require: name => {
      if (['node:fs', 'node:os', 'node:path', 'node:crypto'].includes(name)) return require(name);
      if (name === './config.cjs')
        return { resolveReleaseConfig: () => ({ apiUrl: 'https://api.example.invalid', deploymentMode: 'SaaS' }) };
      // Any other dependency is absent, so importing one fails this test.
      throw new Error(`Module absent from production context: ${name}`);
    },
  });
  assert.equal(fixtureProcess.exitCode, 0, errors.join('\n'));
  assert.equal(JSON.parse(output[0]).deploymentMode, 'SaaS');
});

test('local env files cannot override trusted production config', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'taskrite-release-test-'));
  try {
    for (const file of ['.env', '.env.local', '.env.production.local'])
      fs.writeFileSync(
        path.join(root, file),
        'REACT_APP_API_BASE_URL=https://localhost:7248\nREACT_APP_DEPLOYMENT_MODE=Enterprise\nREACT_APP_LOCAL_SECRET=do-not-bundle',
      );
    fs.writeFileSync(
      path.join(root, '.env.production'),
      'REACT_APP_API_BASE_URL=https://api.example.com\nREACT_APP_DEPLOYMENT_MODE=SaaS',
    );
    const config = resolveReleaseConfig(root, {});
    assert.equal(config.apiUrl, 'https://api.example.com');
    assert.equal(config.deploymentMode, 'SaaS');
    assert.equal(config.environment.REACT_APP_LOCAL_SECRET, undefined);
  } finally {
    for (const file of ['.env', '.env.local', '.env.production.local', '.env.production'])
      fs.unlinkSync(path.join(root, file));
    fs.rmdirSync(root);
  }
});
test('clean checkout has an explicit Free SaaS default', () => {
  const config = resolveReleaseConfig(os.tmpdir(), {});
  assert.equal(config.apiUrl, 'https://api.example.com');
  assert.equal(config.deploymentMode, 'SaaS');
});
test('explicit alternate deployment preserves Enterprise support', () => {
  const config = resolveReleaseConfig(os.tmpdir(), {
    REACT_APP_API_BASE_URL: 'https://git.example.org:8443/',
    REACT_APP_DEPLOYMENT_MODE: 'Enterprise',
  });
  assert.equal(config.apiUrl, 'https://git.example.org:8443');
  assert.equal(config.deploymentMode, 'Enterprise');
});
for (const url of [
  'http://api.example.com',
  'https://localhost',
  'https://localhost.',
  'https://a.localhost',
  'https://127.0.0.1',
  'https://127.1',
  'https://2130706433',
  'https://[::1]',
  'https://0.0.0.0',
  'https://user:pass@api.example.com',
  'https://api.example.com/?token=x',
  '',
  'not-a-url',
]) {
  test(`reject invalid release API: ${url.replace('user:pass', 'userinfo')}`, () =>
    assert.throws(() => resolveReleaseConfig(os.tmpdir(), { REACT_APP_API_BASE_URL: url })));
}
test('invalid mode fails instead of silently falling back', () =>
  assert.throws(() => resolveReleaseConfig(os.tmpdir(), { REACT_APP_DEPLOYMENT_MODE: 'unknown' })));
test('Vite public settings are allowlisted and legacy aliases cannot conflict', () => {
  const config = resolveReleaseConfig(os.tmpdir(), {
    VITE_API_BASE_URL: 'https://example.invalid',
    VITE_DEPLOYMENT_MODE: 'Enterprise',
    VITE_ENABLE_CLIENT_CONSOLE: 'true',
    VITE_PRIVATE_KEY: 'must-not-bundle',
    PRIVATE_KEY: 'must-not-bundle',
  });
  assert.deepEqual(config.environment, {
    VITE_API_BASE_URL: 'https://example.invalid',
    VITE_DEPLOYMENT_MODE: 'Enterprise',
    VITE_ENABLE_CLIENT_CONSOLE: 'true',
  });
  assert.throws(
    () =>
      resolveReleaseConfig(os.tmpdir(), {
        VITE_API_BASE_URL: 'https://example.invalid',
        REACT_APP_API_BASE_URL: 'https://other.invalid',
      }),
    /Conflicting/,
  );
});
test('an API behind the same web server needs no address of its own', () => {
  const config = resolveReleaseConfig(os.tmpdir(), { VITE_API_BASE_URL: 'same-origin' });
  assert.equal(config.apiUrl, 'same-origin');
  assert.equal(config.environment.VITE_API_BASE_URL, 'same-origin');
});
test('Vite API aliases retain production rejection rules', () => {
  for (const url of ['http://example.invalid', 'https://localhost', 'https://127.1', '']) {
    assert.throws(() => resolveReleaseConfig(os.tmpdir(), { VITE_API_BASE_URL: url }));
  }
});

test('actual Vite graph integrity rejects tampering, missing lazy chunks and unsafe cache names', () => {
  const crypto = require('node:crypto');
  const { verifyIntegrity } = require('./artifact-integrity.cjs');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'taskrite-vite-integrity-'));
  const expected = { apiUrl: 'https://example.invalid', deploymentMode: 'SaaS' };
  const chunk = 'static/js/index.012345ab.js';
  const lazy = 'static/js/privacy.012345ab.js';
  const files = {
    'index.html': `<script type="module" src="/${chunk}"></script>`,
    'web.config': fs.readFileSync(path.join(__dirname, '../public/web.config'), 'utf8'),
    [chunk]: 'import("./privacy.012345ab.js");',
    [lazy]: 'export default 1;',
  };
  const graph = {
    'index.html': { isEntry: true, file: chunk, dynamicImports: ['privacy.tsx'] },
    'privacy.tsx': { file: lazy },
  };
  function write() {
    files['vite-manifest.json'] = JSON.stringify(graph);
    const hashes = {};
    for (const [file, text] of Object.entries(files)) {
      fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
      fs.writeFileSync(path.join(root, file), text);
      hashes[file] = crypto.createHash('sha256').update(text).digest('hex');
    }
    fs.writeFileSync(
      path.join(root, 'taskrite-release.json'),
      JSON.stringify({ ...expected, bundler: 'vite', hashes }),
    );
  }
  try {
    write();
    assert.equal(verifyIntegrity(root, expected).chunks, 2);
    write();
    fs.appendFileSync(path.join(root, chunk), 'tampered');
    assert.throws(() => verifyIntegrity(root, expected), /Artifact changed/);
    write();
    graph['index.html'].dynamicImports = ['missing.tsx'];
    write();
    assert.throws(() => verifyIntegrity(root, expected), /Missing Vite chunk/);
    graph['index.html'].dynamicImports = ['privacy.tsx'];
    files['static/js/plain.js'] = 'plain';
    graph['privacy.tsx'].file = 'static/js/plain.js';
    write();
    assert.throws(() => verifyIntegrity(root, expected), /IIS cache policy/);
    graph['privacy.tsx'].file = lazy;
    write();
    fs.writeFileSync(path.join(root, 'leaked.map'), '{}');
    assert.throws(() => verifyIntegrity(root, expected), /source maps/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
