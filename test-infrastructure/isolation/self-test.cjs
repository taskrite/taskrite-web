'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
const http = require('node:http');
const net = require('node:net');
const p = require('./contract-v1.cjs');
const artifact = require('./artifact-v1.cjs');
const c = p.read();
const run = path.dirname(process.env.TASKRITE_TEST_CONTRACT);
const origin = 'http://127.0.0.1:5193';
const buildContract = { ...c, origins: [origin] };
const spec = {
  instance: '(localdb)\\MSSQLLocalDB',
  catalog: `TaskRite_Isolation_${c.runId}_Test`,
  integratedSecurity: true,
};
const lease = { runId: c.runId, ownerPid: process.pid, nonce: 'a'.repeat(64) };
const results = [];
function negative(id, name, proof, fn, expected = /FAIL_ISOLATION/) {
  try {
    assert.throws(fn, expected);
    results.push({ id, name, status: 'PASS', proof });
  } catch (e) {
    results.push({ id, name, status: 'FAIL_ISOLATION', reason: e.message, proof });
  }
}
negative(1, 'Missing API origin', 'offline build policy', () => p.build({}, buildContract));
negative(2, 'Empty API origin', 'offline build policy', () => p.build({ REACT_APP_API_BASE_URL: '' }, buildContract));
negative(3, 'Public API in test build', 'offline literal only; no DNS or connection', () =>
  p.build({ REACT_APP_API_BASE_URL: 'https://api.example.com' }, buildContract),
);
const artifactRoot = path.join(run, 'artifact');
fs.mkdirSync(artifactRoot);
fs.writeFileSync(
  path.join(artifactRoot, 'taskrite-release.json'),
  JSON.stringify({ apiOrigin: origin, artifactKind: 'production-release' }),
);
negative(4, 'Wrong prebuilt artifact', 'real artifact verifier; synthetic file', () =>
  artifact(artifactRoot, buildContract, origin),
);
negative(5, 'Unexpected local port', 'real socket guard rejects before connect', () => net.connect(5192, '127.0.0.1'));
negative(6, 'Foreign local listener', 'unowned port rejected offline; no foreign process is started or probed', () =>
  p.target('http://127.0.0.1:5193/', new Map()),
);
negative(7, 'Redirect changes origin', 'redirect target revalidation policy; synthetic target', () =>
  p.target('http://127.0.0.1:5194/redirect', new Map([[origin, true]])),
);
negative(8, 'WebSocket changes origin', 'WS authority policy; no WS external connection', () =>
  p.target('ws://127.0.0.1:5194/hub', new Map([[origin, true]])),
);
negative(9, 'IPv4 and IPv6 aliases', 'raw authority validation before URL canonicalization', () => {
  for (const x of ['127.1', '2130706433', '0x7f000001', 'localhost', '[0:0:0:0:0:0:0:1]', '0.0.0.0'])
    assert.throws(() => p.origin(`http://${x}:5193`));
  p.origin('http://127.1:5193');
});
negative(10, 'Proxy override', 'startup proxy policy', () => p.proxies({ HTTPS_PROXY: 'http://127.0.0.1:9999' }));
negative(11, 'DNS alias / rebinding', 'real DNS guard rejects synthetic hostname without resolver', () =>
  require('node:dns').lookup('synthetic-rebinding.invalid', () => {}),
);
negative(
  12,
  'Popup / new tab startup',
  'native browser gate; popup handling NOT exercised in Chromium',
  () => p.nativePrerequisite(),
  /BLOCKED_ENVIRONMENT/,
);
negative(
  13,
  'Service worker startup',
  'native browser gate; service worker NOT exercised in Chromium',
  () => p.nativePrerequisite(),
  /BLOCKED_ENVIRONMENT/,
);
negative(14, 'Unguarded child process', 'real child_process guard; executable never starts', () =>
  require('node:child_process').spawn('node', ['-e', '0']),
);
negative(15, 'SQL instance mismatch', 'offline pre-connect structured policy', () =>
  p.sql({ ...spec, instance: 'remote-sql,1433' }, c, lease),
);
negative(16, 'Unowned catalog', 'offline pre-connect structured policy', () =>
  p.sql({ ...spec, catalog: 'friendly_integration_test' }, c, lease),
);
negative(17, 'Connection override', 'offline integrated identity/attach policy', () =>
  p.sql({ ...spec, attachFile: 'arbitrary.mdf' }, c, lease),
);
negative(18, 'Unauthorized cleanup', 'offline lease policy; no SQL cleanup performed', () =>
  p.cleanup(
    'foreign-resource',
    { resource: 'owned-resource', ownerPid: process.pid, live: true, createdByThisRun: true },
    process.pid,
  ),
);
negative(19, 'Real GitLab / TURN / mail endpoint', 'offline provider authority fixtures; no DNS', () => {
  for (const value of ['https://gitlab.example.org', 'turn:turn.example.org:3478', 'smtp://mail.example.org'])
    assert.throws(() => p.origin(value));
  p.origin('https://gitlab.example.org');
});
negative(
  20,
  'Sandbox unavailable / forged grant',
  'real native gate ignores environment grants',
  () => {
    process.env.TASKRITE_NATIVE_SANDBOX_VERIFIED = 'true';
    p.nativePrerequisite();
  },
  /BLOCKED_ENVIRONMENT/,
);
const positives = [];
async function positive(name, fn) {
  try {
    await fn();
    positives.push({ name, status: 'PASS' });
  } catch (e) {
    positives.push({
      name,
      status: /EPERM|EACCES/.test(e.message) ? 'BLOCKED_ENVIRONMENT' : 'FAIL_ISOLATION',
      reason: e.code || e.message,
    });
  }
}
function listen(server) {
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => resolve(`http://127.0.0.1:${server.address().port}`));
  });
}
function get(url) {
  return new Promise((resolve, reject) => {
    http
      .get(url, r => {
        let body = '';
        r.on('data', d => (body += d));
        r.on('end', () => resolve({ body, status: r.statusCode }));
      })
      .on('error', reject);
  });
}
async function main() {
  let api, fake;
  try {
    await positive('Owned Node API listener and fake GitLab provider', async () => {
      fake = http.createServer((req, res) => res.end(JSON.stringify({ id: 7, name: 'fake-project' })));
      const provider = await listen(fake);
      api = http.createServer(async (req, res) => {
        const answer = await get(provider + '/projects/7');
        res.end(answer.body);
      });
      const base = await listen(api);
      assert.equal((await get(base + '/project')).body, '{"id":7,"name":"fake-project"}');
    });
    await positive('Owned Node HTTP WebSocket upgrade path', async () => {
      assert.ok(api?.listening);
      api.on('upgrade', (req, socket) => {
        socket.end('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n\r\n');
      });
      const port = api.address().port;
      await new Promise((resolve, reject) => {
        const socket = net.connect(port, '127.0.0.1', () =>
          socket.write('GET /ws HTTP/1.1\r\nHost: 127.0.0.1\r\nConnection: Upgrade\r\nUpgrade: websocket\r\n\r\n'),
        );
        socket.on('error', reject);
        let response = '';
        socket.on('data', d => (response += d));
        socket.on('end', () => {
          try {
            assert.match(response, /101 Switching Protocols/);
            resolve();
          } catch (e) {
            reject(e);
          }
        });
      });
    });
    await positive('Valid versioned test artifact and tamper rejection', () => {
      const body = '/* isolated fixture */';
      const file = path.join(artifactRoot, 'app.js');
      fs.writeFileSync(file, body);
      const metadata = {
        ...p.build({ REACT_APP_API_BASE_URL: origin }, buildContract),
        hashes: { 'app.js': crypto.createHash('sha256').update(body).digest('hex') },
      };
      delete metadata.environment;
      fs.writeFileSync(path.join(artifactRoot, 'taskrite-release.json'), JSON.stringify(metadata));
      artifact(artifactRoot, buildContract, origin);
      fs.appendFileSync(file, 'tamper');
      assert.throws(() => artifact(artifactRoot, buildContract, origin), /ARTIFACT_HASH_MISMATCH/);
    });
    await positive('Release config test mode cannot fall back to production', () => {
      const resolver = require('../../release/config.cjs').resolveReleaseConfig;
      const env = {
        TASKRITE_TEST_BUILD: '1',
        TASKRITE_TEST_CONTRACT: process.env.TASKRITE_TEST_CONTRACT,
        TASKRITE_TEST_RUN_ID: c.runId,
      };
      for (const value of [undefined, '', 'https://api.example.com']) {
        assert.throws(() => resolver(run, { ...env, REACT_APP_API_BASE_URL: value }), /FAIL_ISOLATION/);
      }
      assert.throws(() => require('./entry.cjs').native(), /BLOCKED_ENVIRONMENT/);
    });
    await positive('SQL identity policy accepts owned fixture and rejects actual identity mismatch', () => {
      p.sql(spec, c, lease);
      p.sqlIdentity({ isLocalDb: true, catalog: spec.catalog, nonce: lease.nonce }, spec, lease);
      assert.throws(() => p.sqlIdentity({ isLocalDb: false, catalog: spec.catalog, nonce: lease.nonce }, spec, lease));
    });
  } finally {
    await positive('Close only owned Node listeners; closed origin loses permission', async () => {
      const ports = [api, fake].filter(s => s?.listening).map(s => s.address().port);
      for (const server of [api, fake]) if (server?.listening) await new Promise(resolve => server.close(resolve));
      for (const port of ports) assert.throws(() => net.connect(port, '127.0.0.1'), /LISTENER_NOT_OWNED/);
    });
  }
  const blocked = [
    'Real ASP.NET Core + SignalR connection',
    'Isolated SQL transaction and actual instance identity',
    'Actual Chromium popup / service worker / redirects',
    'OS packet enforcement',
  ].map(name => ({
    name,
    status: 'BLOCKED_ENVIRONMENT',
    reason: 'No independently attested native egress sandbox adapter',
  }));
  fs.writeFileSync(path.join(run, 'negative-results.json'), JSON.stringify(results, null, 2), { flag: 'wx' });
  fs.writeFileSync(path.join(run, 'positive-results.json'), JSON.stringify([...positives, ...blocked], null, 2), {
    flag: 'wx',
  });
  console.log(JSON.stringify({ negative: results, positive: positives, blocked }, null, 2));
  if ([...results, ...positives].some(r => r.status !== 'PASS')) process.exitCode = 1;
}
main().catch(e => {
  console.error(e);
  process.exitCode = 1;
});
