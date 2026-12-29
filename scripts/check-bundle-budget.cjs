#!/usr/bin/env node
// Fails when the startup payload (what index.html loads before any route) grows past its budget.
// Run after `npm run build`:  node scripts/check-bundle-budget.cjs [buildDir]
//
// Budgets are gzip sizes. Raise them deliberately, in the same change that explains why.
'use strict';
const fs = require('fs');
const path = require('path');
const { gzipSync } = require('zlib');

const BUDGET = {
  startupJsGzip: 170 * 1024, // measured 2026-11: ~154 KB (index + vendor-react)
  startupCssGzip: 45 * 1024, // measured 2026-11: ~40 KB
};

const buildDir = path.resolve(process.argv[2] || 'build');
const html = fs.readFileSync(path.join(buildDir, 'index.html'), 'utf8');
const assets = [...html.matchAll(/(?:src|href)="(\/static\/(?:js|css)\/[^"]+)"/g)].map(m => m[1]);
if (!assets.length) {
  console.error('No startup assets found in index.html; is this a production build?');
  process.exit(2);
}

const totals = { js: 0, css: 0 };
for (const asset of assets) {
  const gzip = gzipSync(fs.readFileSync(path.join(buildDir, asset))).length;
  totals[asset.endsWith('.css') ? 'css' : 'js'] += gzip;
  console.log(`${(gzip / 1024).toFixed(1).padStart(7)} KB gz  ${asset}`);
}

const kb = n => `${(n / 1024).toFixed(1)} KB`;
const failures = [];
if (totals.js > BUDGET.startupJsGzip) failures.push(`startup JS ${kb(totals.js)} > budget ${kb(BUDGET.startupJsGzip)}`);
if (totals.css > BUDGET.startupCssGzip)
  failures.push(`startup CSS ${kb(totals.css)} > budget ${kb(BUDGET.startupCssGzip)}`);
console.log(
  `startup JS ${kb(totals.js)} / ${kb(BUDGET.startupJsGzip)}, CSS ${kb(totals.css)} / ${kb(BUDGET.startupCssGzip)}`,
);
if (failures.length) {
  console.error('Bundle budget exceeded:\n  ' + failures.join('\n  '));
  process.exit(1);
}
