#!/usr/bin/env node
// "New code must be clean" gate. The existing code base has a lint backlog, so this reports only problems a
// change introduces:
//   - ESLint: problems on added/edited lines that did not already exist in the base version of the file
//     (matched by rule + message), so mechanical edits on old lines do not count as new debt;
//   - Prettier: formatting of files the change adds (existing files are not reformatted wholesale).
//
//   node scripts/lint-changed.cjs                 # against origin/main (or $LINT_BASE_REF)
//   node scripts/lint-changed.cjs --base=HEAD     # uncommitted changes only
//   node scripts/lint-changed.cjs --fix           # apply ESLint/Prettier fixes to those files
'use strict';
const { execFileSync, spawnSync } = require('child_process');
const path = require('path');

const args = process.argv.slice(2);
const fix = args.includes('--fix');
const baseArg = args.find(a => a.startsWith('--base='));
const base = baseArg ? baseArg.slice('--base='.length) : process.env.LINT_BASE_REF || 'origin/main';
const root = path.resolve(__dirname, '..');
const git = (...a) => execFileSync('git', a, { cwd: root, encoding: 'utf8', maxBuffer: 256 << 20 });
const lines = text =>
  text
    .split('\n')
    .map(s => s.trim())
    .filter(Boolean);

let mergeBase;
try {
  mergeBase = base === 'HEAD' ? 'HEAD' : lines(git('merge-base', base, 'HEAD'))[0];
} catch (error) {
  console.error(`Could not find merge base with ${base}: ${error.message}`);
  process.exit(2);
}

const untracked = new Set(lines(git('ls-files', '--others', '--exclude-standard')));
const added = new Set([...lines(git('diff', '--name-only', '--diff-filter=A', mergeBase)), ...untracked]);
const changed = new Set([...lines(git('diff', '--name-only', '--diff-filter=ACMR', mergeBase)), ...untracked]);
const renamedFrom = new Map(
  lines(git('diff', '--name-status', '--diff-filter=R', mergeBase))
    .map(l => l.split('\t'))
    .map(([, from, to]) => [to, from]),
);

const isLintable = f => /^(src|e2e|visual)\/.*\.(ts|tsx)$/.test(f) && !f.startsWith('src/i18n/locales/');
const isFormattable = f =>
  /\.(ts|tsx|js|cjs|mjs|css|json|md|yml|yaml)$/.test(f) &&
  !/^(build|audit|artifacts|docs|public|\.tmp)\//.test(f) &&
  f !== 'package-lock.json' &&
  !f.startsWith('src/i18n/locales/');

function changedLines(file) {
  if (added.has(file)) return null; // whole file is new
  const ranges = new Set();
  for (const m of git('diff', '-U0', mergeBase, '--', file).matchAll(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/gm)) {
    const start = Number(m[1]);
    const count = m[2] === undefined ? 1 : Number(m[2]);
    for (let i = 0; i < count; i++) ranges.add(start + i);
  }
  return ranges;
}

function baseText(file) {
  const from = renamedFrom.get(file) || file;
  try {
    return git('show', `${mergeBase}:${from}`);
  } catch {
    return null;
  }
}

const signature = m => `${m.ruleId ?? 'parse'}\u0000${m.message}`;

async function main() {
  let failed = false;
  const lintable = [...changed].filter(isLintable);
  if (lintable.length) {
    const eslintDir = path.dirname(require.resolve('eslint/package.json', { paths: [root] }));
    const { ESLint } = require(path.join(eslintDir, 'lib', 'api.js'));
    const eslint = new ESLint({ cwd: root, fix });
    const results = await eslint.lintFiles(lintable);
    if (fix) await ESLint.outputFixes(results);
    let count = 0;
    // Problems the base versions of the changed files had and no longer have, by rule + message. Code moved
    // from one file to another (a component split into hooks, say) takes its old problems with it; they are
    // matched against this pool instead of being reported as new.
    const freed = new Map();
    const unmatched = [];
    for (const result of results) {
      const file = path.relative(root, result.filePath).split(path.sep).join('/');
      const touched = changedLines(file);
      const candidates = result.messages.filter(m => !touched || touched.has(m.line));
      // Files without new candidates still matter: problems they lost may have moved elsewhere.
      // A problem the base version already had (same rule and message) is old debt, not a new problem.
      const budget = new Map();
      const previous = touched ? baseText(file) : null;
      if (previous !== null) {
        const [old] = await eslint.lintText(previous, { filePath: result.filePath });
        for (const m of old.messages) budget.set(signature(m), (budget.get(signature(m)) || 0) + 1);
        for (const m of result.messages) {
          if (candidates.includes(m)) continue;
          const s = signature(m);
          if (budget.get(s)) budget.set(s, budget.get(s) - 1);
        }
      }
      for (const m of candidates) {
        const s = signature(m);
        if (budget.get(s)) {
          budget.set(s, budget.get(s) - 1);
          continue;
        }
        unmatched.push({ file, m });
      }
      for (const [s, left] of budget) if (left > 0) freed.set(s, (freed.get(s) || 0) + left);
    }
    // Base files of renamed/split sources that are no longer lintable still free their problems.
    let moved = 0;
    for (const { file, m } of unmatched) {
      const s = signature(m);
      if (freed.get(s)) {
        freed.set(s, freed.get(s) - 1);
        moved++;
        continue;
      }
      count++;
      console.log(
        `${file}:${m.line}:${m.column}  ${m.severity === 2 ? 'error' : 'warning'}  ${m.message}  (${m.ruleId ?? 'parse'})`,
      );
    }
    console.log(
      `ESLint: ${lintable.length} changed file(s), ${count} new problem(s)${moved ? `, ${moved} moved with their code` : ''}.`,
    );
    if (count) failed = true;
  }

  const formattable = [...added].filter(isFormattable);
  if (formattable.length) {
    console.log(`Prettier: ${formattable.length} new file(s)`);
    const prettierDir = path.dirname(require.resolve('prettier/package.json', { paths: [root] }));
    const status = spawnSync(
      process.execPath,
      [path.join(prettierDir, 'bin', 'prettier.cjs'), fix ? '--write' : '--check', '--ignore-unknown', ...formattable],
      { cwd: root, stdio: 'inherit' },
    ).status;
    if (status !== 0) failed = true;
  }

  if (!lintable.length && !formattable.length) console.log(`No lintable changes against ${base}.`);
  process.exit(failed ? 1 : 0);
}

main().catch(error => {
  console.error(error);
  process.exit(2);
});
