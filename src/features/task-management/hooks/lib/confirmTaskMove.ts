import type { AppDialog } from './workspaceTypes';
import type { ProductColumn, Task } from '../../types';
import { confirmDefinitionOfDone } from '../../utils/planning/definitionOfDone';
import { confirmWipLimit } from '../../utils/planning/taskPlanning';

type ConfirmTaskMoveOptions = {
  task: Task;
  targetColumnId: number;
  columns: ProductColumn[];
  /** Tasks currently in a board column: all of them, not only the filtered ones. */
  getColumnTasks: (columnId: number) => Array<{ id: number }>;
  locale: string;
  confirm: AppDialog['confirm'];
  /** False once the product or session changed while a dialog was open; the move is then dropped. */
  isCurrent?: () => boolean;
};

/** Asks about open acceptance criteria and the target column's WIP limit; resolves false when the move must not run. */
export async function confirmTaskMove({
  task,
  targetColumnId,
  columns,
  getColumnTasks,
  locale,
  confirm,
  isCurrent = () => true,
}: ConfirmTaskMoveOptions): Promise<boolean> {
  if (!(await confirmDefinitionOfDone(task, targetColumnId, columns, locale, confirm)) || !isCurrent()) return false;
  const othersInTarget = getColumnTasks(targetColumnId).filter(item => item.id !== task.id).length;
  return (await confirmWipLimit(task, targetColumnId, columns, othersInTarget, locale, confirm)) && isCurrent();
}
