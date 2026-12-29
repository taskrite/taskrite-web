import { taskTypeOutline } from '../taskTemplates';
import {
  buildQuickCreateInitialForm,
  hasQuickCreateValidationErrors,
  resetQuickCreateAfterSuccess,
  resolveDefaultTaskColumn,
  validateQuickCreateTask,
} from '../quickCreateTask';
import type { ProductColumn, Task } from '@/features/task-management/types';

const columns = [
  {
    id: 3,
    productId: 1,
    columnName: 'review',
    columnLabel: 'Review',
    columnOrder: 3,
    icon: '',
    color: 'purple',
    status: 'review',
    isDefault: false,
  },
  {
    id: 1,
    productId: 1,
    columnName: 'todo',
    columnLabel: 'Todo',
    columnOrder: 1,
    icon: '',
    color: 'blue',
    status: 'todo',
    isDefault: true,
  },
  {
    id: 2,
    productId: 1,
    columnName: 'doing',
    columnLabel: 'Doing',
    columnOrder: 2,
    icon: '',
    color: 'yellow',
    status: 'inprogress',
    isDefault: false,
  },
] satisfies ProductColumn[];

const messages = {
  titleRequired: 'Title is required',
  columnRequired: 'Column is required',
  sprintInvalid: 'Sprint is invalid',
  storyPointsInvalid: 'Story points are invalid',
  dueDateInvalid: 'Due date is invalid',
};

describe('quick create task helpers', () => {
  it('resolves originating column before the product default column', () => {
    expect(resolveDefaultTaskColumn(columns, 2)?.id).toBe(2);
    expect(resolveDefaultTaskColumn(columns)?.id).toBe(1);
    expect(resolveDefaultTaskColumn([{ ...columns[2], status: 'inprogress', isDefault: false }])?.id).toBe(2);
  });

  it('builds initial quick create form from current sprint and default column', () => {
    expect(
      buildQuickCreateInitialForm(columns, { id: 10, productId: 1, name: 'Sprint 10', status: 'active' })
        .productColumnId,
    ).toBe(1);
    expect(
      buildQuickCreateInitialForm(columns, { id: 10, productId: 1, name: 'Sprint 10', status: 'active' }).sprintIds,
    ).toEqual([10]);
  });

  it('validates required backend fields and product-local sprint ids', () => {
    const errors = validateQuickCreateTask(
      { title: '', assignee: '', productColumnId: 999, sprintIds: [20] },
      columns,
      [{ id: 10, productId: 1, name: 'Sprint 10', status: 'active' }],
      messages,
    );

    expect(errors).toMatchObject({
      title: 'Title is required',
      productColumnId: 'Column is required',
      sprintIds: 'Sprint is invalid',
    });
    expect(hasQuickCreateValidationErrors(errors)).toBe(true);
  });

  it.each([undefined, '', '   '])('allows an unassigned task (%s)', assignee => {
    expect(
      validateQuickCreateTask({ title: 'Unassigned work', assignee, productColumnId: 1 }, columns, [], messages),
    ).toEqual({});
  });

  it('resets task-specific fields for create another while preserving useful context', () => {
    const form = {
      title: 'Original',
      description: 'Body',
      productColumnId: 2,
      priority: 'high',
      assignee: 'Ada',
      assigneeId: 1,
      dueDate: '2026-10-10',
      storyPoints: 8,
    } satisfies Partial<Task>;

    // The next task keeps the type and starts again from its outline.
    expect(
      resetQuickCreateAfterSuccess(form, { id: 10, productId: 1, name: 'Sprint 10', status: 'active' }, 'en'),
    ).toMatchObject({
      title: '',
      description: taskTypeOutline('task', 'en'),
      productColumnId: 2,
      priority: 'high',
      assignee: 'Ada',
      assigneeId: 1,
      dueDate: '',
      storyPoints: null,
      sprintIds: [10],
    });
  });

  it('keeps the sprint chosen in the form for the next task, including no sprint', () => {
    const sprint = { id: 10, productId: 1, name: 'Sprint 10', status: 'active' } as const;
    expect(resetQuickCreateAfterSuccess({ title: 'A', sprintIds: [12] }, sprint)).toMatchObject({
      sprintIds: [12],
      sprintId: 12,
    });
    expect(resetQuickCreateAfterSuccess({ title: 'A', sprintIds: [] }, sprint)).toMatchObject({
      sprintIds: [],
      sprintId: null,
    });
  });
});
