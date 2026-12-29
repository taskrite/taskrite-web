'use strict';
// Static verification only. This command never launches a browser/server or resolves DNS.
const fs = require('node:fs');
const path = require('node:path');
const p = require('./contract-v1.cjs');
const root = path.resolve(__dirname, '../..');
const failures = [];
for (const file of fs.readdirSync(path.join(root, 'scripts'))) {
  if (!/\.(cjs|js)$/.test(file)) continue;
  const source = fs.readFileSync(path.join(root, 'scripts', file), 'utf8');
  if (
    /chromium|puppeteer|playwright|react-scripts\/scripts\/build|https\.request|http\.request|fetch\(/.test(source) &&
    !source.slice(0, 240).includes("isolation/entry.cjs').native()")
  )
    failures.push(`scripts/${file}: unregistered native entry`);
}
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
for (const name of ['test', 'test:ci', 'release:test', 'test:isolation'])
  if (!pkg.scripts[name].includes('isolation/runner.cjs')) failures.push(`${name}: missing runner`);
if (!fs.readFileSync(path.join(root, 'playwright.config.ts'), 'utf8').includes("isolation/entry.cjs').native()"))
  failures.push('Playwright startup gate missing');
if (!fs.readFileSync(path.join(root, 'src/test/setupTests.ts'), 'utf8').includes("isolation/entry.cjs').jest()"))
  failures.push('Jest bootstrap gate missing');
console.log(
  JSON.stringify(
    {
      version: p.VERSION,
      status: failures.length ? 'FAIL_ISOLATION' : 'PASS',
      failures,
      scope:
        'Mutable web JS entrypoints, package frontdoors, Playwright and Jest; not exhaustive cross-repository enforcement',
      nativeNetwork: 'BLOCKED_ENVIRONMENT',
    },
    null,
    2,
  ),
);
process.exitCode = failures.length ? 1 : 0;
