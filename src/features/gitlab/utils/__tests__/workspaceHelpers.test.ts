jest.mock('react-router-dom', () => ({ matchPath: jest.fn() }));
import { registerProductKeys } from '@/lib/format/productKeys';
import type { TaskItem } from '@/features/task-management';
import type { MergeRequestItem } from '../../types';
import { approvalsPendingText, gitLabStatusText, inferTaskMatch } from '../workspaceHelpers';

const task = (id: number, title: string, extra: Partial<TaskItem> = {}) =>
  ({ id, title, productId: 1, ...extra }) as TaskItem;
const mr = (extra: Partial<MergeRequestItem>) =>
  ({
    configId: 3,
    projectId: 'p',
    baseUrl: 'https://gitlab.invalid',
    id: 1,
    iid: 9,
    title: 'Change',
    state: 'opened',
    draft: false,
    ...extra,
  }) as MergeRequestItem;

beforeEach(() => registerProductKeys([{ id: 1, name: 'Acme Mobil' }], 1));

test('a product task key in the branch or title links the task with high confidence', () => {
  const tasks = [task(1, 'Payment redirect'), task(2, 'Tokenization')];
  expect(inferTaskMatch(mr({ sourceBranch: 'feature/AM-2-tokens' }), tasks)).toEqual({
    task: tasks[1],
    confidence: 'high',
  });
  expect(inferTaskMatch(mr({ title: 'Fix am-1 callbacks' }), tasks)).toEqual({ task: tasks[0], confidence: 'high' });
});

test('keys of unknown products and plain numbers do not match', () => {
  const tasks = [task(1, 'Payment redirect')];
  expect(inferTaskMatch(mr({ title: 'Follow up COVID-1 notes' }), tasks).confidence).toBe('none');
});

test('raw GitLab states get readable labels and approvals are pluralised', () => {
  expect(gitLabStatusText('en', 'opened')).toBe('Open');
  expect(gitLabStatusText('tr', 'not_approved')).toBe('Onay gerekli');
  expect(gitLabStatusText('en', 'something-new')).toBeUndefined();
  expect(approvalsPendingText('en', 1)).toBe('1 approval pending');
  expect(approvalsPendingText('en', 2)).toBe('2 approvals pending');
});
