import type { TaskItem } from '@/features/task-management';
import type { ProductColumn } from '../../types';
import { findTaskColumn, isTaskDone, workflowTone } from '../taskWorkflow';

const columns: ProductColumn[] = [
  { id: 1, columnName: 'todo', columnLabel: 'To do', status: 'todo' },
  { id: 2, columnName: 'shipped', columnLabel: 'Shipped', status: 'done' },
];
const task = (extra: object) => ({ id: 1, title: 'Task', status: 'todo', ...extra }) as TaskItem;

it('finds the column by id and only falls back to the status name without one', () => {
  expect(findTaskColumn(task({ productColumnId: 2 }), columns)?.id).toBe(2);
  expect(findTaskColumn(task({ status: 'shipped' }), columns)?.id).toBe(2);
  expect(findTaskColumn(task({ productColumnId: 7, status: 'shipped' }), columns)).toBeNull();
});

it('decides "done" by the column, or by release status when the column is unknown', () => {
  expect(isTaskDone(task({ productColumnId: 2 }), columns)).toBe(true);
  expect(isTaskDone(task({ productColumnId: 1, status: 'production' }), columns)).toBe(false);
  expect(isTaskDone(task({ productColumnId: 7, status: 'production' }), columns)).toBe(true);
  expect(isTaskDone(task({ productColumnId: 7, status: 'done' }), columns)).toBe(false);
});

it('gives unknown or missing statuses a neutral tone', () => {
  expect(workflowTone('In-Progress')).toBe('info');
  expect(workflowTone('ready-to-deploy')).toBe('warning');
  expect(workflowTone('done')).toBe('success');
  expect(workflowTone('custom')).toBe('neutral');
  expect(workflowTone(null)).toBe('neutral');
});
