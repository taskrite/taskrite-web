'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
// Explicit dev dependencies: the regression harness must not rely on CRA transitives.
const { SaxesParser } = require('saxes');
const yaml = require('js-yaml');
const root = path.resolve(__dirname, '..');
function xmlTree(source) {
  const stack = [],
    parser = new SaxesParser();
  let result;
  parser.on('opentag', tag => {
    const node = { name: tag.name, attrs: tag.attributes, children: [] };
    if (stack.length) stack.at(-1).children.push(node);
    else result = node;
    stack.push(node);
  });
  parser.on('closetag', () => stack.pop());
  parser.on('error', error => {
    throw error;
  });
  parser.write(source).close();
  return result;
}
const child = (node, name) => node.children.find(item => item.name === name);
const server = child(xmlTree(fs.readFileSync(path.join(root, 'public/web.config'), 'utf8')), 'system.webServer');
const rewrite = child(server, 'rewrite');
const outbound = child(rewrite, 'outboundRules');
const rules = outbound.children.filter(node => node.name === 'rule');
const preconditions = child(outbound, 'preConditions').children;
// Evaluate the actual XML header rules, not a second production policy function.
// This proves rule intent and regressions, NOT IIS module execution.
function cacheFor(uri, type = 'text/html', status = 200) {
  let header = '';
  for (const rule of rules) {
    assert.equal(child(rule, 'match').attrs.serverVariable, 'RESPONSE_CACHE_CONTROL');
    const pre = preconditions.find(node => node.attrs.name === rule.attrs.preCondition);
    if (
      pre &&
      !pre.children.every(condition => {
        assert.equal(
          condition.attrs.matchType,
          undefined,
          'Outbound preconditions accept patterns, not inbound IsFile checks.',
        );
        const values = { '{REQUEST_URI}': uri, '{RESPONSE_CONTENT_TYPE}': type, '{RESPONSE_STATUS}': String(status) };
        assert.ok(Object.hasOwn(values, condition.attrs.input));
        return new RegExp(condition.attrs.pattern, 'i').test(values[condition.attrs.input]);
      })
    )
      continue;
    if (!new RegExp(child(rule, 'match').attrs.pattern).test(header)) continue;
    header = child(rule, 'action').attrs.value;
    if (rule.attrs.stopProcessing === 'true') break;
  }
  return header;
}
test('XML parses and mutable responses cannot inherit the old global cache header', () => {
  assert.equal(child(child(server, 'staticContent'), 'clientCache').attrs.cacheControlMode, 'DisableCache');
  const headers = child(child(server, 'httpProtocol'), 'customHeaders').children;
  assert.ok(headers.some(n => n.name === 'remove' && n.attrs.name === 'Cache-Control'));
  assert.ok(!headers.some(n => n.name === 'add' && n.attrs.name === 'Cache-Control'));
});
test('web app sends browser security headers', () => {
  const headers = child(child(server, 'httpProtocol'), 'customHeaders').children.filter(n => n.name === 'add');
  const value = name => headers.find(n => n.attrs.name === name)?.attrs.value;
  assert.equal(value('X-Content-Type-Options'), 'nosniff');
  assert.equal(value('X-Frame-Options'), 'SAMEORIGIN');
  assert.equal(value('Referrer-Policy'), 'strict-origin-when-cross-origin');
  assert.match(value('Strict-Transport-Security'), /^max-age=\d{8,}/);
  assert.ok(value('Permissions-Policy').includes('camera=(self)'));
  const csp = value('Content-Security-Policy-Report-Only') ?? value('Content-Security-Policy');
  assert.ok(csp, 'a Content-Security-Policy (report-only or enforced) is required');
  for (const directive of ["default-src 'self'", "object-src 'none'", "base-uri 'self'", "frame-ancestors 'self'"])
    assert.ok(csp.includes(directive), directive);
  assert.ok(!/script-src[^;]*'unsafe-(inline|eval)'/.test(csp), 'scripts must not allow unsafe-inline or unsafe-eval');
});
test('HTML, SPA fallback and mutable PWA/config files always revalidate', () => {
  for (const uri of [
    '/',
    '/index.html',
    '/login',
    '/dashboard',
    '/crm/task-management',
    '/manifest.json',
    '/asset-manifest.json',
    '/taskrite-release.json',
    '/runtime-config.json',
    '/service-worker.js',
    '/process-polyfill.js',
    '/static/js/main.js',
  ]) {
    assert.equal(cacheFor(uri), 'no-cache, max-age=0, must-revalidate', uri);
  }
});
test('only successful fingerprinted JS/CSS assets receive immutable', () => {
  for (const [uri, type] of [
    ['/static/js/main.a12345ff.js', 'application/javascript'],
    ['/static/js/123.ab123456.chunk.js?x=1', 'text/javascript; charset=utf-8'],
    ['/static/css/main.1234abcd.css', 'text/css'],
  ]) {
    assert.equal(cacheFor(uri, type), 'public, max-age=31536000, immutable');
    assert.equal(cacheFor(uri, 'text/html'), 'no-cache, max-age=0, must-revalidate');
    assert.equal(cacheFor(uri, type, 404), 'no-cache, max-age=0, must-revalidate');
  }
  for (const uri of [
    '/main.a12345ff.js',
    '/static/js/main.123.js',
    '/static/js/service-worker.js',
    '/static/js/main.1234abcd.js.map',
    '/static/js/main.1234abcd.js/extra',
  ]) {
    assert.equal(cacheFor(uri, 'application/javascript'), 'no-cache, max-age=0, must-revalidate');
  }
});
test('SPA deep links retain file/folder exclusions and index fallback', () => {
  const spa = child(rewrite, 'rules').children.find(node => node.attrs.name === 'React SPA');
  assert.equal(child(spa, 'action').attrs.url, '/index.html');
  assert.deepEqual(
    child(spa, 'conditions').children.map(n => [n.attrs.matchType, n.attrs.negate]),
    [
      ['IsFile', 'true'],
      ['IsDirectory', 'true'],
    ],
  );
});
// Compares the text of nginx.conf with web.config. It does not run nginx.
test('nginx image keeps the IIS security headers, cache policy and SPA fallback', () => {
  const conf = fs.readFileSync(path.join(root, 'nginx.conf'), 'utf8').replace(/^\s*#.*$/gm, '');
  const headers = Object.fromEntries(
    [...conf.matchAll(/^\s*add_header (\S+) "([^"]*)" always;/gm)].map(match => [match[1], match[2]]),
  );
  const iis = child(child(server, 'httpProtocol'), 'customHeaders').children.filter(node => node.name === 'add');
  assert.deepEqual(headers, Object.fromEntries(iis.map(node => [node.attrs.name, node.attrs.value])));
  assert.match(conf, /add_header Cache-Control \$taskrite_cache_control always;/);
  // An add_header inside a location would silently drop every inherited header.
  assert.ok([...conf.matchAll(/location [^{]*\{([^}]*)\}/g)].every(match => !match[1].includes('add_header')));

  const [, fallback] = /default\s+"([^"]+)";/.exec(conf);
  const [, pattern, immutable] = /"~(\^[^"]+)"\s+"([^"]+)";/.exec(conf);
  const nginxCache = (uri, status = 200) => (new RegExp(pattern).test(`${status}:${uri}`) ? immutable : fallback);
  for (const [uri, type] of [
    ['/static/js/main.a12345ff.js', 'application/javascript'],
    ['/static/js/123.ab123456.chunk.js', 'text/javascript'],
    ['/static/css/main.1234abcd.css', 'text/css'],
    ['/index.html', 'text/html'],
    ['/static/js/main.js', 'application/javascript'],
    ['/main.a12345ff.js', 'application/javascript'],
    ['/static/js/main.1234abcd.js.map', 'application/json'],
  ])
    for (const status of [200, 404])
      assert.equal(nginxCache(uri, status), cacheFor(uri, type, status), `${status} ${uri}`);

  assert.match(conf, /location \/ \{\s*try_files \$uri \/index\.html;\s*\}/);
  assert.match(conf, /location \/static\/ \{\s*try_files \$uri =404;\s*\}/);
  assert.match(conf, /location ~ \\\.map\$ \{ return 404; \}/);
  assert.match(fs.readFileSync(path.join(root, 'release/Dockerfile.production'), 'utf8'), /^COPY nginx\.conf /m);
});
test('frontend CI scopes public API configuration to release steps and accepts both actual artifacts', () => {
  const workflow = yaml.load(fs.readFileSync(path.join(root, '.github/workflows/frontend-quality.yml'), 'utf8'));
  const quality = workflow.jobs.quality;
  assert.equal(quality.env, undefined);
  assert.deepEqual(quality.strategy.matrix.os, ['windows-latest', 'ubuntu-latest']);
  const units = quality.steps.find(step => step.run === 'npm run test:ci');
  assert.equal(units.env.REACT_APP_API_BASE_URL, undefined);
  assert.equal(units.env.VITE_API_BASE_URL, undefined);
  assert.ok(quality.steps.some(step => step.run === 'npm ci'));
  assert.ok(quality.steps.some(step => step.uses?.startsWith('actions/upload-artifact@')));
  const smoke = workflow.jobs['artifact-smoke'];
  assert.equal(smoke.needs, 'quality');
  assert.deepEqual(smoke.strategy.matrix['artifact-os'], quality.strategy.matrix.os);
  assert.equal(smoke['runs-on'], 'ubuntu-latest');
  assert.ok(smoke.steps.some(step => step.uses?.startsWith('actions/download-artifact@')));
  assert.ok(smoke.steps.some(step => step.run === 'npm run release:smoke'));
  for (const job of Object.values(workflow.jobs))
    for (const step of job.steps) assert.notEqual(step['continue-on-error'], true);
});
test('a failed CI run keeps the test output, whose folder is hidden', () => {
  const workflow = yaml.load(fs.readFileSync(path.join(root, '.github/workflows/frontend-quality.yml'), 'utf8'));
  const upload = workflow.jobs.quality.steps.find(step => step.with?.path === '.tmp/test-runs/*/output.log');
  assert.equal(upload.if, 'failure()');
  assert.equal(upload.with['include-hidden-files'], true);
});
test('the frontend runner accepts flags that choose tests and no flag that can load code', () => {
  const { parseFrontendArgs } = require('./isolation/frontend-args.cjs');
  const once = ['--watchAll=false', '--runInBand'];
  for (const [args, expected] of [
    [[], []],
    [
      ['src/lib', '--testPathPattern=a|b'],
      ['src/lib', '--testPathPattern=a|b'],
    ],
    [['-t', 'keeps the draft'], ['--testNamePattern=keeps the draft']],
    [['--testNamePattern', 'draft'], ['--testNamePattern=draft']],
    [['--testNamePattern=draft'], ['--testNamePattern=draft']],
    [['-u'], ['--updateSnapshot']],
  ])
    assert.deepEqual(parseFrontendArgs(args), { harnessArgs: [...expected, ...once], watch: false });
  assert.deepEqual(parseFrontendArgs(['--watch']), { harnessArgs: ['--watchAll=true', '--runInBand'], watch: true });
  for (const args of [
    ['--config=other.cjs'],
    ['--setupFiles', 'other.cjs'],
    ['--testEnvironment=node'],
    ['--testNamePattern='],
    ['--testNamePatternX=a'],
    ['-t'],
    ['-t', '--config=other.cjs'],
    ['-tu'],
    ['--'],
  ])
    assert.throws(() => parseFrontendArgs(args), /RUNNER_OVERRIDE_FORBIDDEN/, args.join(' '));
});
test('native admission rejects missing and forged grants before native imports', () => {
  const previous = process.env.TASKRITE_NATIVE_ADMISSION;
  try {
    delete process.env.TASKRITE_NATIVE_ADMISSION;
    assert.throws(() => require('./isolation/native-admission.cjs').verify(), /BLOCKED_ENVIRONMENT/);
    process.env.TASKRITE_NATIVE_ADMISSION = path.join(root, '.tmp/forged-admission.json');
    process.env.TASKRITE_NATIVE_SANDBOX_VERIFIED = 'true';
    assert.throws(() => require('./isolation/native-admission.cjs').verify(), /BLOCKED_ENVIRONMENT/);
  } finally {
    if (previous === undefined) delete process.env.TASKRITE_NATIVE_ADMISSION;
    else process.env.TASKRITE_NATIVE_ADMISSION = previous;
    delete process.env.TASKRITE_NATIVE_SANDBOX_VERIFIED;
  }
});
test('Linux admission checks kernel identity, privileges, routes and protected grant ownership', () => {
  const vm = require('node:vm');
  const code = fs.readFileSync(path.join(__dirname, 'isolation/native-admission.cjs'), 'utf8');
  function fixture(change = () => {}) {
    const file = '/run/taskrite-smoke-' + 'a'.repeat(32) + '/admission.json';
    const state = {
      grant: {
        version: 'TaskRiteNativeNetwork/V1',
        uid: 1001,
        netns: 'net:[2]',
        hostNetns: 'net:[1]',
        mountns: 'mnt:[2]',
        hostMountns: 'mnt:[1]',
        expires: Date.now() + 60_000,
      },
      stat: { uid: 0, mode: 0o755, isSymbolicLink: () => false },
      status:
        'NoNewPrivs:\t1\n' +
        ['CapInh', 'CapPrm', 'CapEff', 'CapBnd', 'CapAmb'].map(n => n + ':\t0000000000000000').join('\n'),
      devices: 'header\nheader\n lo: 0\n',
      routes: 'Iface Destination\n',
      ipv6: '000 00 000 00 lo\n',
    };
    change(state);
    const module = { exports: {} };
    const fakeFs = {
      lstatSync: () => state.stat,
      readlinkSync: name => (name.endsWith('/mnt') ? 'mnt:[2]' : 'net:[2]'),
      readFileSync: name =>
        name === file
          ? JSON.stringify(state.grant)
          : name === '/proc/self/status'
            ? state.status
            : name === '/proc/net/dev'
              ? state.devices
              : name === '/proc/net/route'
                ? state.routes
                : name === '/proc/net/ipv6_route'
                  ? state.ipv6
                  : assert.fail(name),
    };
    vm.runInNewContext(code, {
      module,
      require: name => (name === 'node:fs' ? fakeFs : require(name)),
      process: { platform: 'linux', getuid: () => 1001, env: { TASKRITE_NATIVE_ADMISSION: file } },
    });
    return module.exports.verify;
  }
  assert.equal(fixture()().netns, 'net:[2]'); // Model only; not an actual OS admission.
  for (const mutate of [
    s => {
      s.grant.netns = 'net:[1]';
    },
    s => {
      s.grant.hostNetns = 'net:[2]';
    },
    s => {
      s.grant.mountns = 'mnt:[1]';
    },
    s => {
      s.grant.hostMountns = 'mnt:[2]';
    },
    s => {
      s.grant.uid = 1002;
    },
    s => {
      s.grant.expires = 0;
    },
    s => {
      s.stat.uid = 1001;
    },
    s => {
      s.stat.mode = 0o777;
    },
    s => {
      s.stat.isSymbolicLink = () => true;
    },
    s => {
      s.status = s.status.replace('NoNewPrivs:\t1', 'NoNewPrivs:\t0');
    },
    s => {
      s.status = s.status.replace('CapEff:\t0000000000000000', 'CapEff:\t0000000000000001');
    },
    s => {
      s.devices += 'eth0: 0\n';
    },
    s => {
      s.routes += 'eth0 00000000\n';
    },
    s => {
      s.ipv6 += '000 00 000 00 eth0\n';
    },
  ])
    assert.throws(fixture(mutate), /BLOCKED_ENVIRONMENT/);
});
