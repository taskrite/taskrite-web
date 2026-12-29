import { exportRowsToXlsx, type SpreadsheetRow } from '@/lib/files/spreadsheetExport';
import { translate } from '@/i18n';
import type { ProductColumn, Task } from '../../types';
import { formatPickerDate } from '../taskDisplay';
import { taskStatusLabel } from './columnLabels';

/** A spreadsheet cell of the description holds only its beginning. */
const DESCRIPTION_LENGTH = 200;

function toRow(task: Task, columns: ProductColumn[], locale: string): SpreadsheetRow {
  const column = (name: string) => translate(locale, `ui.taskExport.${name}`);
  return {
    ID: task.id,
    [column('title')]: task.title,
    [column('description')]: task.description?.substring(0, DESCRIPTION_LENGTH) || '',
    [column('status')]: taskStatusLabel(task, locale, columns),
    [column('priority')]: task.priority,
    [column('assignee')]: task.assignee,
    [column('dueDate')]: task.dueDate,
    [column('tags')]: Array.isArray(task.tags) ? task.tags.join(', ') : task.tags,
    [column('commentCount')]: task.commentCount ?? task.comments?.length ?? 0,
    [column('attachmentCount')]: task.attachmentCount ?? task.attachments?.length ?? 0,
    [column('createdAt')]: task.createdAt,
  };
}

/** Downloads the tasks as an Excel file. */
export function exportTasksToExcel(tasks: Task[], columns: ProductColumn[], locale: string) {
  const rows = tasks.map(task => toRow(task, columns, locale));
  void exportRowsToXlsx(rows, 'Tasks', `tasks_${formatPickerDate(new Date())}.xlsx`);
}
