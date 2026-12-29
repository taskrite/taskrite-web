import { translate } from '@/i18n';
import type { DialogOptions } from '@/context/AppDialogContext';
import { openCriteriaCount } from './acceptanceChecklist';

type DoneColumn = { id: number; status?: string | null };
type DoneTask = {
  productColumnId?: number | null;
  subtasks?: { isCompleted: boolean }[];
  subtaskCount?: number;
  completedSubtaskCount?: number;
  acceptanceCriteria?: string | null;
};

export type DefinitionOfDoneIssue =
  { kind: 'openSubtasks'; count: number } | { kind: 'openCriteria'; count: number } | { kind: 'skippedReview' };

/**
 * Definition of Done checks for a move into a "done" column: open sub-tasks, and skipping a review column the
 * product's workflow has. They are warnings, not blocks: the team can still close the work after confirming.
 */
export function definitionOfDoneIssues(
  task: DoneTask,
  targetColumnId: number,
  columns: DoneColumn[],
): DefinitionOfDoneIssue[] {
  const target = columns.find(column => column.id === targetColumnId);
  const source = columns.find(column => column.id === task.productColumnId);
  if (target?.status !== 'done' || source?.status === 'done') return [];
  const issues: DefinitionOfDoneIssue[] = [];
  const open = task.subtasks
    ? task.subtasks.filter(subtask => !subtask.isCompleted).length
    : Math.max((task.subtaskCount ?? 0) - (task.completedSubtaskCount ?? 0), 0);
  if (open > 0) issues.push({ kind: 'openSubtasks', count: open });
  const openCriteria = openCriteriaCount(task.acceptanceCriteria);
  if (openCriteria > 0) issues.push({ kind: 'openCriteria', count: openCriteria });
  const hasReview = columns.some(column => column.status === 'review');
  if (hasReview && source && source.status !== 'review') issues.push({ kind: 'skippedReview' });
  return issues;
}

/** Asks for confirmation when a move breaks the Definition of Done. Resolves true when the move may go ahead. */
export async function confirmDefinitionOfDone(
  task: DoneTask,
  targetColumnId: number,
  columns: DoneColumn[],
  locale: string,
  confirm: (options: DialogOptions) => Promise<boolean>,
): Promise<boolean> {
  const issues = definitionOfDoneIssues(task, targetColumnId, columns);
  if (issues.length === 0) return true;
  const lines = issues.map(
    issue =>
      `• ${
        issue.kind === 'openSubtasks'
          ? translate(locale, 'definitionOfDone.openSubtasks', { count: issue.count })
          : issue.kind === 'openCriteria'
            ? translate(locale, 'definitionOfDone.openCriteria', { count: issue.count })
            : translate(locale, 'definitionOfDone.skippedReview')
      }`,
  );
  return confirm({
    title: translate(locale, 'definitionOfDone.title'),
    description: [translate(locale, 'definitionOfDone.intro'), ...lines].join('\n'),
    confirmText: translate(locale, 'definitionOfDone.confirm'),
    cancelText: translate(locale, 'definitionOfDone.cancel'),
    variant: 'normal',
  });
}
