import { exportRowsToXlsx } from '@/lib/files/spreadsheetExport';
import { normalizeTask } from '../../../api/taskData';
import type { ProductColumn, Task } from '../../../types';
import { taskStatusLabel } from '../columnLabels';
import { exportTasksToExcel } from '../exportTasks';

jest.mock('@/lib/files/spreadsheetExport', () => ({ exportRowsToXlsx: jest.fn() }));

const columns = [
  { id: 1, columnLabel: 'To Do' },
  { id: 2, columnLabel: 'With the customer' },
] as ProductColumn[];

test('shows the label the API sent', () => {
  const task = normalizeTask({ id: 1, status: 'done', statusLabel: 'With the customer' });
  expect(taskStatusLabel(task, 'en')).toBe('With the customer');
  expect(taskStatusLabel(normalizeTask({ Id: 1, StatusLabel: 'Done' }), 'tr')).toBe('Tamamlandı');
});

test('resolves the column when the API sent no label, and after a move', () => {
  expect(taskStatusLabel({ productColumnId: 2 }, 'en', columns)).toBe('With the customer');
  expect(taskStatusLabel({ productColumnId: 2, statusLabel: 'To Do' }, 'en', columns)).toBe('With the customer');
});

test('shows nothing instead of a wrong "To do" when the status is not known', () => {
  const task = normalizeTask({ id: 1, productColumnId: 9 });
  expect(taskStatusLabel(task, 'en', columns)).toBe('');
});

test('the Excel export names the column of every task', () => {
  const tasks = [{ id: 1, productColumnId: 2, status: 'todo' }] as Task[];
  exportTasksToExcel(tasks, columns, 'en');
  const [rows] = (exportRowsToXlsx as jest.Mock).mock.calls[0];
  expect(rows[0].Status).toBe('With the customer');
});
