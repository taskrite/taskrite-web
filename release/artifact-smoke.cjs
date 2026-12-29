require('../test-infrastructure/isolation/entry.cjs').native();
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
const { chromium } = require('@playwright/test');
const { resolveReleaseConfig } = require('./config.cjs');

async function verifyArtifact(directory = process.argv[2] || process.env.BUILD_PATH || 'build') {
  const root = path.resolve(directory);
  const expected = resolveReleaseConfig(process.cwd());
  require('./artifact-integrity.cjs').verifyIntegrity(root, expected);
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'taskrite-release.json'), 'utf8'));
  assert.equal(manifest.apiUrl, expected.apiUrl, 'Artifact API differs from release configuration.');
  assert.equal(manifest.deploymentMode, expected.deploymentMode, 'Artifact deployment mode differs.');
  assert.ok(Object.keys(manifest.hashes).includes('index.html'));
  assert.ok(
    Object.keys(manifest.hashes).includes('web.config'),
    'IIS cache configuration is missing from artifact integrity checks.',
  );
  const normalizeLines = value => value.replace(/\r\n/g, '\n');
  assert.equal(
    normalizeLines(fs.readFileSync(path.join(root, 'web.config'), 'utf8')),
    normalizeLines(fs.readFileSync(path.join(__dirname, '../public/web.config'), 'utf8')),
    'Artifact IIS configuration differs from reviewed source.',
  );
  for (const [relative, hash] of Object.entries(manifest.hashes)) {
    const full = path.resolve(root, relative);
    assert.ok(full.startsWith(root + path.sep), 'Invalid artifact path.');
    assert.equal(
      crypto.createHash('sha256').update(fs.readFileSync(full)).digest('hex'),
      hash,
      `Artifact changed: ${relative}`,
    );
  }
  const mime = {
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.png': 'image/png',
    '.svg': 'image/svg+xml',
    '.json': 'application/json',
    '.woff2': 'font/woff2',
    '.ico': 'image/x-icon',
  };
  const server = http.createServer((request, response) => {
    let file = path.resolve(root, '.' + decodeURIComponent(new URL(request.url, 'http://localhost').pathname));
    if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile())
      file = path.join(root, 'index.html');
    response.setHeader('Content-Type', mime[path.extname(file)] || 'text/html');
    response.end(fs.readFileSync(file));
  });
  let browser;
  const results = [],
    errors = [],
    unexpected = [],
    apiOrigins = new Set();
  try {
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    const base = 'http://127.0.0.1:' + server.address().port;
    browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({ serviceWorkers: 'block' });
    // Observe console.error even though the production artifact normally silences it.
    // Browser-only instrumentation; no application code or release flag is changed.
    await context.addInitScript(() => {
      const error = console.error.bind(console);
      Object.defineProperty(console, 'error', { get: () => error, set: () => {}, configurable: false });
    });
    await context.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.origin === base) return route.continue();
      if (url.origin === expected.apiOrigin) {
        apiOrigins.add(url.origin);
        // No real API request leaves Chromium, including auth/SMTP/DB operations.
        if (url.pathname === '/api/customer-ticket-portal/artifact-smoke') {
          return route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({
              customer: {
                id: 1,
                productId: 1,
                companyName: 'Artifact Smoke Customer',
                contactName: 'Synthetic Contact',
                contactEmail: 'smoke@example.invalid',
                isActive: true,
                openTicketCount: 0,
                totalTicketCount: 0,
                createdAt: '2026-01-01T00:00:00Z',
              },
              tickets: [],
            }),
          });
        }
        return route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
      }
      unexpected.push(url.origin + url.pathname);
      return route.abort();
    });
    await context.routeWebSocket('**/*', socket => {
      unexpected.push(new URL(socket.url()).origin);
      socket.close();
    });
    const page = await context.newPage();
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (message.type() === 'error') errors.push(message.text());
    });
    const loadedAssets = new Set();
    page.on('response', response => {
      const url = new URL(response.url());
      if (url.origin === base && /^\/static\//.test(url.pathname)) {
        loadedAssets.add(url.pathname);
        if (response.status() !== 200) errors.push(`Asset HTTP ${response.status()}: ${url.pathname}`);
      }
    });
    for (const route of ['/login', '/dashboard', '/register', '/customer-portal/artifact-smoke']) {
      await page.goto(base + route);
      const mounted = route.startsWith('/customer-portal/')
        ? page.getByText('Artifact Smoke Customer', { exact: true }).first()
        : route === '/register' && expected.deploymentMode === 'SaaS'
          ? page.locator('#workspaceName')
          : page.locator('#login-username');
      await mounted.waitFor({ state: 'visible', timeout: 15000 });
      // Anonymous /dashboard must preserve the existing redirect to login.
      if (route === '/dashboard') assert.equal(new URL(page.url()).pathname, '/login');
      await page.reload();
      await mounted.waitFor({ state: 'visible', timeout: 15000 });
      await page.evaluate(() => document.fonts.ready);
      assert.ok(await page.locator('link[rel="stylesheet"]').count(), 'Production CSS missing.');
      assert.ok(
        await page.evaluate(() => [...document.styleSheets].some(sheet => sheet.cssRules.length > 0)),
        'Production CSS did not load.',
      );
      await page.waitForTimeout(100);
      assert.equal(await page.locator('meta[name="taskrite-api-url"]').getAttribute('content'), expected.apiUrl);
      assert.equal(
        await page.locator('meta[name="taskrite-deployment-mode"]').getAttribute('content'),
        expected.deploymentMode,
      );
      const text = await page.locator('body').innerText();
      assert.ok(text.trim().length > 80, `Blank page: ${route}`);
      if (route === '/register' && expected.deploymentMode === 'SaaS')
        assert.ok((await page.locator('#workspaceName').count()) > 0, 'SaaS registration did not mount.');
      results.push({ route, result: 'PASS' });
    }
    assert.deepEqual(errors, [], 'Unexpected browser console/page errors.');
    assert.deepEqual(unexpected, [], 'Unexpected external requests (all blocked).');
    assert.ok(
      [...loadedAssets].some(url => url.endsWith('.css')),
      'No production CSS response.',
    );
    assert.ok([...loadedAssets].filter(url => url.endsWith('.js')).length > 1, 'Lazy route chunks were not loaded.');
    const viteManifest = JSON.parse(fs.readFileSync(path.join(root, 'vite-manifest.json'), 'utf8'));
    assert.ok(
      loadedAssets.has('/' + viteManifest['src/features/customer-desk/pages/CustomerTicketPortal.tsx'].file),
      'Lazy portal route chunk missing.',
    );
    assert.ok(apiOrigins.has(expected.apiOrigin), 'Actual application did not use the expected API origin.');
    const result = {
      apiOrigin: expected.apiOrigin,
      deploymentMode: expected.deploymentMode,
      routes: results,
      consoleErrors: errors,
      unexpectedRequests: unexpected,
      network: 'kernel network namespace with loopback only + intercepted synthetic API',
      nativeIsolation: require('../test-infrastructure/isolation/native-admission.cjs').verify(),
    };
    fs.writeFileSync(path.join(root, 'taskrite-release-acceptance.json'), JSON.stringify(result, null, 2));
    console.log(JSON.stringify(result));
    return result;
  } finally {
    if (browser) await browser.close();
    server.close();
  }
}

if (require.main === module)
  verifyArtifact().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
module.exports = { verifyArtifact };
