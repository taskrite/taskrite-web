import type { MergeRequestDiffFile, MergeRequestDiffHunk, MergeRequestItem } from '../types';

// Very large merge requests would freeze the diff view, so only a bounded part of each one is parsed.
const MAX_FILES = 200;
const MAX_DIFF_CHARACTERS = 200_000;
const MAX_DIFF_LINES = 3_000;

function getFileExtension(path: string) {
  const parts = path.split('.');
  return parts.length > 1 ? parts[parts.length - 1].toLowerCase() : '';
}

/** Splits one unified diff into hunks with old and new line numbers. */
function parseUnifiedDiff(diff: string) {
  const hunks: MergeRequestDiffHunk[] = [];
  let currentHunk: MergeRequestDiffHunk | null = null;
  let additions = 0;
  let deletions = 0;
  let oldLine = 0;
  let newLine = 0;

  const startHunk = (header: string) => {
    const hunk: MergeRequestDiffHunk = { header, lines: [] };
    hunks.push(hunk);
    return hunk;
  };

  for (const content of diff.slice(0, MAX_DIFF_CHARACTERS).split('\n').slice(0, MAX_DIFF_LINES)) {
    if (content.startsWith('@@')) {
      oldLine = Number(content.match(/-(\d+)/)?.[1] ?? 0);
      newLine = Number(content.match(/\+(\d+)/)?.[1] ?? 0);
      currentHunk = startHunk(content);
      continue;
    }

    currentHunk ??= startHunk('Diff');

    if (content.startsWith('+')) {
      currentHunk.lines.push({ type: 'addition', content, oldNumber: null, newNumber: newLine });
      additions += 1;
      newLine += 1;
    } else if (content.startsWith('-')) {
      currentHunk.lines.push({ type: 'deletion', content, oldNumber: oldLine, newNumber: null });
      deletions += 1;
      oldLine += 1;
    } else if (content.startsWith('\\')) {
      // "\ No newline at end of file" belongs to neither side.
      currentHunk.lines.push({ type: 'meta', content, oldNumber: null, newNumber: null });
    } else {
      currentHunk.lines.push({ type: 'context', content, oldNumber: oldLine, newNumber: newLine });
      oldLine += 1;
      newLine += 1;
    }
  }

  return { hunks, additions, deletions };
}

export function parseMergeRequestChanges(changes: MergeRequestItem['changes']): MergeRequestDiffFile[] {
  if (!Array.isArray(changes)) return [];

  return changes.slice(0, MAX_FILES).map((change, index) => {
    const displayPath = change.displayPath || change.newPath || change.oldPath || '-';
    return {
      id: `${displayPath}-${index}`,
      oldPath: change.oldPath || '',
      newPath: change.newPath || '',
      displayPath,
      status: (change.status as MergeRequestDiffFile['status']) || 'modified',
      extension: getFileExtension(displayPath),
      ...parseUnifiedDiff(change.diff || ''),
    };
  });
}
