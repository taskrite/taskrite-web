import {
  buildTaskUpdatePayload,
  isStaleTaskRealtimeUpdate,
  mergeRealtimeTaskUpdate,
  rollbackOptimisticTaskMove,
} from '../taskManagementStateUtils';
import { normalizeTask } from '@/features/task-management/api/taskData';
import type { Task } from '@/features/task-management/types';

const task = (patch: Partial<Task> = {}): Task => ({
  id: 1,
  productId: 10,
  title: 'Original',
  description: 'Draft',
  status: 'todo',
  priority: 'medium',
  assignee: 'Actor',
  dueDate: '',
  createdAt: '',
  tags: '',
  comments: [],
  attachments: [],
  revision: '0x000000000000000A',
  productColumnId: 1,
  ...patch,
});

test('normalization and mutation payload carry the exact server revision', () => {
  const normalized = normalizeTask({ Id: 1, Revision: '0x00000000000000FF' });
  expect(normalized.revision).toBe('0x00000000000000FF');
  expect(buildTaskUpdatePayload(task({ revision: normalized.revision }), 10).expectedRevision).toBe(
    normalized.revision,
  );
});

test('a newer timestamp cannot override an older rowversion', () => {
  const current = task({ updatedAt: '2020-01-01' });
  const incoming = task({ title: 'Stale', revision: '0x0000000000000009', updatedAt: '2030-01-01' });
  expect(mergeRealtimeTaskUpdate(current, incoming)).toBe(current);
});

test('a newer rowversion wins despite older or inconsistent timestamps', () => {
  expect(
    isStaleTaskRealtimeUpdate(
      task({ revision: '0x000000000000000B', updatedAt: '2000-01-01' }),
      task({ updatedAt: '2030-01-01' }),
    ),
  ).toBe(false);
});

test('missing or invalid event revisions cannot erase a versioned canonical task', () => {
  const current = task();
  for (const revision of [undefined, 'broken'])
    expect(mergeRealtimeTaskUpdate(current, task({ revision, title: 'Unverified' }))).toBe(current);
});

test('legacy timestamp behavior remains when no server revision exists', () => {
  expect(
    isStaleTaskRealtimeUpdate(
      task({ revision: undefined, updatedAt: '2020-01-01' }),
      task({ revision: undefined, updatedAt: '2025-01-01' }),
    ),
  ).toBe(true);
});

test('failed optimistic move cannot roll back a newer canonical revision', () => {
  const original = task();
  const canonical = task({ revision: '0x000000000000000B', title: 'Newer', productColumnId: 2, branchName: null });
  expect(rollbackOptimisticTaskMove(canonical, original, 2, null)).toBe(canonical);
});
