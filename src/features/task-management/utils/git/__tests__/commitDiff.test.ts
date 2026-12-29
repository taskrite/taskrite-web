import { parseCommitDiff } from '../commitDiff';

describe('parseCommitDiff', () => {
  it('parses modified files with hunks and line counts', () => {
    const files = parseCommitDiff(`--- a/src/example.ts
+++ b/src/example.ts
@@ -1,3 +1,3 @@
 const kept = true;
-const oldValue = 1;
+const newValue = 2;`);

    expect(files).toHaveLength(1);
    expect(files[0]).toMatchObject({
      oldPath: 'a/src/example.ts',
      newPath: 'b/src/example.ts',
      displayPath: 'src/example.ts',
      status: 'modified',
      additions: 1,
      deletions: 1,
    });
    expect(files[0].hunks[0].lines.map(line => line.type)).toEqual(['context', 'deletion', 'addition']);
  });

  it('detects added, deleted, and renamed files', () => {
    const files = parseCommitDiff(`--- /dev/null
+++ b/src/new.ts
@@
+export const created = true;
--- a/src/old.ts
+++ /dev/null
@@
-export const removed = true;
--- a/src/name-old.ts
+++ b/src/name-new.ts
@@
 export const renamed = true;`);

    expect(files.map(file => file.status)).toEqual(['added', 'deleted', 'renamed']);
    expect(files.map(file => file.displayPath)).toEqual(['src/new.ts', 'src/old.ts', 'src/name-new.ts']);
  });
});
