import { parseMergeRequestChanges } from '../mergeRequestDiff';

const change = (diff: string, extra = {}) => ({
  oldPath: 'src/a.ts',
  newPath: 'src/a.ts',
  displayPath: 'src/a.ts',
  status: 'modified',
  diff,
  ...extra,
});

test('numbers old and new lines per hunk and counts the changes', () => {
  const [file] = parseMergeRequestChanges([
    change('@@ -4,3 +7,3 @@ fn\n same\n-old\n+new\n\\ No newline at end of file\n@@ -20 +30 @@\n+tail'),
  ]);
  expect(file).toMatchObject({ extension: 'ts', additions: 2, deletions: 1 });
  expect(file.hunks.map(hunk => hunk.header)).toEqual(['@@ -4,3 +7,3 @@ fn', '@@ -20 +30 @@']);
  expect(file.hunks[0].lines.map(line => [line.type, line.oldNumber, line.newNumber])).toEqual([
    ['context', 4, 7],
    ['deletion', 5, null],
    ['addition', null, 8],
    ['meta', null, null],
  ]);
  expect(file.hunks[1].lines[0].newNumber).toBe(30);
});

test('text before the first hunk header is kept in its own hunk', () => {
  const [file] = parseMergeRequestChanges([change('+orphan')]);
  expect(file.hunks).toEqual([
    { header: 'Diff', lines: [{ type: 'addition', content: '+orphan', oldNumber: null, newNumber: 0 }] },
  ]);
});

test('missing changes and missing paths have safe defaults', () => {
  expect(parseMergeRequestChanges(undefined)).toEqual([]);
  const [file] = parseMergeRequestChanges([change('', { oldPath: '', newPath: '', displayPath: '', status: '' })]);
  expect(file).toMatchObject({ id: '--0', displayPath: '-', extension: '', status: 'modified' });
});

test('very large merge requests are cut to a bounded number of files and lines', () => {
  const files = parseMergeRequestChanges(Array.from({ length: 250 }, () => change('+x')));
  expect(files).toHaveLength(200);
  const [large] = parseMergeRequestChanges([change('+x\n'.repeat(5000))]);
  expect(large.additions).toBe(3000);
});
