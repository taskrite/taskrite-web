import type { CommitDiffFile, CommitDiffHunk, CommitDiffLine } from '../../types';

function stripDiffPathPrefix(path: string): string {
  return path.replace(/^[ab]\//, '');
}

export function parseCommitDiff(rawDiff: string): CommitDiffFile[] {
  const normalized = rawDiff.replace(/\r\n/g, '\n');
  const sections = normalized
    .split(/\n(?=--- )/g)
    .map(section => section.trim())
    .filter(Boolean);

  return sections.map((section, index) => {
    const lines = section.split('\n');
    const oldLine = lines[0] || '';
    const newLine = lines[1] || '';
    const oldPath = oldLine.replace(/^---\s+/, '').trim();
    const newPath = newLine.replace(/^\+\+\+\s+/, '').trim();
    const normalizedOldPath = stripDiffPathPrefix(oldPath);
    const normalizedNewPath = stripDiffPathPrefix(newPath);
    const displayPath = newPath && newPath !== '/dev/null' ? normalizedNewPath : normalizedOldPath;
    const status: CommitDiffFile['status'] =
      oldPath === '/dev/null'
        ? 'added'
        : newPath === '/dev/null'
          ? 'deleted'
          : normalizedOldPath !== normalizedNewPath
            ? 'renamed'
            : 'modified';

    const hunks: CommitDiffHunk[] = [];
    let currentHunk: CommitDiffHunk | null = null;
    let additions = 0;
    let deletions = 0;

    lines.slice(2).forEach(line => {
      if (line.startsWith('@@')) {
        currentHunk = { header: line, lines: [] };
        hunks.push(currentHunk);
        return;
      }

      const diffLine: CommitDiffLine = line.startsWith('+')
        ? { type: 'addition', content: line }
        : line.startsWith('-')
          ? { type: 'deletion', content: line }
          : line.startsWith('\\')
            ? { type: 'meta', content: line }
            : { type: 'context', content: line };

      if (diffLine.type === 'addition') additions += 1;
      if (diffLine.type === 'deletion') deletions += 1;

      if (!currentHunk) {
        currentHunk = { header: '@@', lines: [] };
        hunks.push(currentHunk);
      }

      currentHunk.lines.push(diffLine);
    });

    return {
      id: `${displayPath}-${index}`,
      oldPath,
      newPath,
      displayPath,
      status,
      hunks,
      additions,
      deletions,
    };
  });
}
