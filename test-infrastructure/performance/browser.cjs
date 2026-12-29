'use strict';
// Admission precedes browser imports, output writes and server startup.
require('../isolation/entry.cjs').native();
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { scenarios, summarize, notMeasured } = require('./plan.cjs');
const { fixtureFor } = require('./fixtures.cjs');

async function run(artifact) {
  require('../isolation/native-admission.cjs').verify();
  const root = path.resolve(artifact);
  const config = require('../../release/config.cjs').resolveReleaseConfig(path.resolve(__dirname, '../..'));
  require('../../release/artifact-integrity.cjs').verifyIntegrity(root, config);
  const { chromium } = require('playwright');
  const output = path.resolve(__dirname, '../../.tmp/frontend-phase3/browser-results.json');
  fs.mkdirSync(path.dirname(output), { recursive: true });
  const results = [];
  let current,
    unknown = [],
    browser;
  const mime = {
    '.html': 'text/html',
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.json': 'application/json',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.ico': 'image/x-icon',
    '.woff2': 'font/woff2',
  };
  const server = http.createServer((req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');
      if (url.pathname === '/__fixture') {
        const original = new URL(url.searchParams.get('url'));
        const data =
          original.origin === new URL(config.apiUrl).origin && req.method === 'GET'
            ? fixtureFor(original, current)
            : undefined;
        res.setHeader('Cache-Control', 'no-store');
        res.setHeader('Content-Type', 'application/json');
        if (data === undefined) {
          unknown.push(`${req.method} ${original.pathname}`);
          res.writeHead(501);
          res.end('{"message":"Unqualified performance fixture"}');
        } else res.end(JSON.stringify(data));
        return;
      }
      let file = path.resolve(root, '.' + decodeURIComponent(url.pathname));
      if (!file.startsWith(root + path.sep)) {
        res.writeHead(403);
        res.end();
        return;
      }
      if (!fs.existsSync(file) || !fs.statSync(file).isFile()) file = path.join(root, 'index.html');
      res.setHeader('Content-Type', mime[path.extname(file)] || 'application/octet-stream');
      res.setHeader(
        'Cache-Control',
        /\.[a-f0-9]{8}\.(js|css)$/.test(file) ? 'public,max-age=31536000,immutable' : 'no-cache',
      );
      res.end(fs.readFileSync(file));
    } catch (error) {
      res.writeHead(500);
      res.end();
      unknown.push(String(error.message));
    }
  });
  const start = Date.now();
  const write = () =>
    fs.writeFileSync(
      output,
      JSON.stringify(
        {
          status:
            results.some(r => r.status !== 'PASS') || results.length < scenarios.length * 10
              ? 'INCOMPLETE'
              : 'PARTIAL_NAVIGATION_ONLY',
          fixtureQualification:
            'Required: unknown DTOs/selectors fail samples; never interpret login/error shell as workload',
          environment: {
            node: process.version,
            browser: browser?.version(),
            platform: process.platform,
            arch: process.arch,
            cpu: require('node:os').cpus()[0]?.model,
            cpuRate: 1,
            network: 'unthrottled loopback synthetic API; no production traffic',
            viewport: { width: 1440, height: 900 },
            artifact: root,
            native: require('../isolation/native-admission.cjs').verify(),
          },
          results,
          aggregates: scenarios.flatMap(s =>
            ['cold', 'warm'].map(cache => {
              const rows = results.filter(r => r.scenario === s.id && r.cache === cache && r.status === 'PASS');
              return {
                scenario: s.id,
                cache,
                navigationMs: summarize(rows.map(r => r.metrics.navigationMs)),
                domNodes: summarize(rows.map(r => r.metrics.domNodes)),
                heapUsedBytes: summarize(rows.map(r => r.metrics.heapUsedBytes)),
                networkRequests: summarize(rows.map(r => r.metrics.networkRequests)),
                transferredBytes: summarize(rows.map(r => r.metrics.transferredBytes)),
              };
            }),
          ),
        },
        null,
        2,
      ),
    );
  try {
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    const base = `http://127.0.0.1:${server.address().port}`;
    browser = await chromium.launch({ headless: true });
    for (const scenario of scenarios)
      for (let repetition = 1; repetition <= 5; repetition++) {
        if (Date.now() - start > 7 * 60_000) {
          write();
          throw new Error('PERFORMANCE_BUDGET_EXCEEDED: remaining scenarios NOT_MEASURED');
        }
        current = scenario;
        const context = await browser.newContext({
          serviceWorkers: 'block',
          viewport: { width: 1440, height: 900 },
          locale: 'en-US',
        });
        const token = [
          'eyJhbGciOiJub25lIn0',
          Buffer.from(
            JSON.stringify({
              nameid: '1',
              unique_name: 'perf',
              role: 'admin',
              exp: Math.floor(Date.now() / 1000) + 3600,
            }),
          ).toString('base64url'),
          'synthetic',
        ].join('.');
        await context.addInitScript(
          ({ base, api, token }) => {
            sessionStorage.setItem('auth_tokens', token);
            localStorage.setItem('taskrite.product.v2.1', '1');
            localStorage.setItem('taskrite.account.v1.1', '1');
            const nativeFetch = window.fetch.bind(window);
            // Keep real static HTTP caching. No Playwright routing (which disables cache).
            // Only API fetches are rewritten to the owned synthetic endpoint; auth code is unchanged.
            window.fetch = (input, init) => {
              const request = new Request(input, init);
              if (new URL(request.url).origin !== api) return nativeFetch(request);
              return nativeFetch(new Request(`${base}/__fixture?url=${encodeURIComponent(request.url)}`, request));
            };
            const perf = (window.__taskritePerf = {
              lcp: null,
              cls: 0,
              longTasks: [],
              urls: new Set(),
              unsupported: [],
            });
            for (const type of ['largest-contentful-paint', 'layout-shift', 'longtask']) {
              try {
                let windowStart = 0,
                  previous = 0,
                  score = 0;
                new PerformanceObserver(list => {
                  for (const entry of list.getEntries()) {
                    if (type === 'largest-contentful-paint') perf.lcp = entry.startTime;
                    if (type === 'longtask') perf.longTasks.push(entry.duration);
                    if (type === 'layout-shift' && !entry.hadRecentInput) {
                      if (entry.startTime - previous > 1000 || entry.startTime - windowStart > 5000) {
                        windowStart = entry.startTime;
                        score = 0;
                      }
                      previous = entry.startTime;
                      score += entry.value;
                      perf.cls = Math.max(perf.cls, score);
                    }
                  }
                }).observe({ type, buffered: true });
              } catch {
                perf.unsupported.push(type);
              }
            }
            const create = URL.createObjectURL.bind(URL),
              revoke = URL.revokeObjectURL.bind(URL);
            URL.createObjectURL = blob => {
              const url = create(blob);
              perf.urls.add(url);
              return url;
            };
            URL.revokeObjectURL = url => {
              perf.urls.delete(url);
              revoke(url);
            };
          },
          { base, api: new URL(config.apiUrl).origin, token },
        );
        const page = await context.newPage();
        const cdp = await context.newCDPSession(page);
        await cdp.send('Network.enable');
        await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
        await cdp.send('Network.setCacheDisabled', { cacheDisabled: false });
        for (const cache of ['cold', 'warm']) {
          unknown = [];
          const errors = [],
            external = [];
          let networkRequests = 0,
            transferredBytes = 0;
          const request = event => {
            networkRequests++;
            if (!event.request.url.startsWith(base + '/') && !/^(data|blob):/.test(event.request.url))
              external.push(event.request.url);
          };
          const loaded = event => {
            transferredBytes += event.encodedDataLength;
          };
          const pageError = error => errors.push(error.message);
          cdp.on('Network.requestWillBeSent', request);
          cdp.on('Network.loadingFinished', loaded);
          page.on('pageerror', pageError);
          const row = {
            scenario: scenario.id,
            repetition,
            cache,
            status: 'FAIL',
            actions: Object.fromEntries(
              scenario.actions.map(action => [
                action,
                notMeasured('Interaction driver requires positive Linux fixture/UX qualification'),
              ]),
            ),
          };
          try {
            const began = performance.now();
            await page.goto(base + scenario.route, { waitUntil: 'load', timeout: 15000 });
            await page.locator(scenario.ready).first().waitFor({ state: 'visible', timeout: 15000 });
            if (scenario.kind === 'tasks') {
              const count = await page.locator('[role="button"][aria-label^="#"]').count();
              if (count !== scenario.tasks) throw new Error(`Fixture task count ${count}, expected ${scenario.tasks}`);
            }
            if (unknown.length || errors.length || external.length)
              throw new Error('Fixture/page/network qualification failed');
            const observed = await page.evaluate(() => {
              const p = window.__taskritePerf;
              return {
                lcpMs: p.lcp,
                cls: p.cls,
                longTaskCount: p.longTasks.length,
                blockingMs: p.longTasks.reduce((sum, duration) => sum + Math.max(0, duration - 50), 0),
                objectUrls: p.urls.size,
                unsupported: p.unsupported,
              };
            });
            const heap = await cdp.send('Runtime.getHeapUsage');
            const dom = await cdp.send('Memory.getDOMCounters');
            const unavailable = name => notMeasured(`Browser PerformanceObserver does not support ${name}`);
            row.metrics = {
              ...observed,
              lcpMs:
                observed.unsupported.includes('largest-contentful-paint') || observed.lcpMs === null
                  ? unavailable('largest-contentful-paint')
                  : observed.lcpMs,
              cls: observed.unsupported.includes('layout-shift') ? unavailable('layout-shift') : observed.cls,
              longTaskCount: observed.unsupported.includes('longtask')
                ? unavailable('longtask')
                : observed.longTaskCount,
              blockingMs: observed.unsupported.includes('longtask') ? unavailable('longtask') : observed.blockingMs,
              navigationMs: performance.now() - began,
              domNodes: dom.nodes,
              eventListeners: dom.jsEventListeners,
              heapUsedBytes: heap.usedSize,
              networkRequests,
              transferredBytes,
              inp: notMeasured('No qualified interaction timeline; load timing is not INP'),
              reactCommitDuration: notMeasured('Production React artifact is not a profiling build'),
              renderCount: notMeasured('No validated React render instrumentation'),
              detachedDom: notMeasured('Requires heap snapshot retention analysis'),
            };
            row.status = 'PASS';
          } catch (error) {
            row.failure = error.message;
            row.metrics = notMeasured('Scenario failed; excluded from aggregates');
          } finally {
            row.unknownFixtures = [...unknown];
            row.pageErrors = errors;
            row.externalRequests = external;
            results.push(row);
            cdp.off('Network.requestWillBeSent', request);
            cdp.off('Network.loadingFinished', loaded);
            page.off('pageerror', pageError);
            write();
          }
        }
        await context.close();
      }
    write();
    if (results.some(row => row.status !== 'PASS'))
      throw new Error('PERFORMANCE_SCENARIOS_FAILED: inspect browser-results.json');
    throw new Error(
      'PERFORMANCE_INTERACTION_QUALIFICATION_PENDING: navigation baseline only; inspect NOT_MEASURED actions',
    );
  } finally {
    await browser?.close();
    await new Promise(resolve => server.close(resolve));
  }
}
module.exports = { run };
