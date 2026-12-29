import {
  buildTaskUpdatePayload,
  isStaleTaskRealtimeUpdate,
  mergeRealtimeTaskIntoList,
  mergeRealtimeTaskUpdate,
  mergeSubtasksUnique,
  mergeTaskAttachmentsUnique,
  mergeTaskCommentsNewestFirst,
  mergeTasksPreservingLiveFields,
  normalizeAssignableEntities,
  normalizeProjectUserOptions,
  normalizeTagsForApi,
  normalizeTaskHistoryEntries,
  normalizeTaskHistoryEntry,
  normalizeTaskGitCommit,
} from '../taskManagementStateUtils';
import type { Task } from '@/features/task-management/types';

const createTask = (overrides: Partial<Task> = {}): Task => ({
  id: 7,
  productId: 3,
  title: 'Implement board',
  description: 'Board details',
  status: 'todo',
  productColumnId: 11,
  priority: 'high',
  assignee: 'Deniz',
  assigneeId: 22,
  assigneePrincipalId: 33,
  dueDate: '2026-09-30',
  createdAt: '2026-09-26',
  tags: 'frontend, urgent',
  comments: [],
  attachments: [],
  sprintIds: [1, 2],
  storyPoints: 8,
  backlogOrder: 12,
  branchName: 'feature/board',
  ...overrides,
});

describe('taskManagementStateUtils', () => {
  describe('normalizeTagsForApi', () => {
    it('returns arrays unchanged', () => {
      expect(normalizeTagsForApi(['api', 'urgent'])).toEqual(['api', 'urgent']);
    });

    it('parses comma separated tag strings', () => {
      expect(normalizeTagsForApi('api, urgent, , frontend')).toEqual(['api', 'urgent', 'frontend']);
    });

    it('parses JSON arrays and wraps JSON objects', () => {
      expect(normalizeTagsForApi('["api","urgent"]')).toEqual(['api', 'urgent']);
      expect(normalizeTagsForApi('{"name":"api"}')).toEqual([{ name: 'api' }]);
    });

    it('falls back to comma split for malformed JSON-like strings', () => {
      expect(normalizeTagsForApi('[api, urgent]')).toEqual(['[api', 'urgent]']);
    });
  });

  describe('buildTaskUpdatePayload', () => {
    it('builds the shared task update API payload', () => {
      expect(buildTaskUpdatePayload(createTask(), 5)).toEqual({
        productId: 5,
        title: 'Implement board',
        description: 'Board details',
        productColumnId: 11,
        priority: 'high',
        assignee: 'Deniz',
        assigneeId: 22,
        assigneePrincipalId: 33,
        dueDate: '2026-09-30',
        tags: ['frontend', 'urgent'],
        expectedSprintRevision: undefined,
        storyPoints: 8,
        backlogOrder: 12,
        branchName: 'feature/board',
      });
    });

    it('applies focused field overrides without rebuilding the entire payload', () => {
      expect(
        buildTaskUpdatePayload(createTask(), 5, {
          description: 'Updated details',
          dueDate: null,
          storyPoints: 13,
        }),
      ).toMatchObject({
        description: 'Updated details',
        dueDate: null,
        storyPoints: 13,
        title: 'Implement board',
        tags: ['frontend', 'urgent'],
      });
    });

    it('keeps metadata edits out of sprint membership writes', () => {
      const task = createTask({ sprintRevision: 7, sprintIds: [1, 2] });
      const metadataPayload = buildTaskUpdatePayload(task, 5, { title: 'Renamed' });
      expect(metadataPayload.sprintIds).toBeUndefined();
      expect(metadataPayload.expectedSprintRevision).toBe(7);

      const membershipPayload = buildTaskUpdatePayload(task, 5, { sprintIds: [1, 3] });
      expect(membershipPayload).toMatchObject({ sprintIds: [1, 3], expectedSprintRevision: 7 });
    });

    it('defaults optional API fields consistently', () => {
      expect(
        buildTaskUpdatePayload(
          createTask({
            description: '',
            assigneeId: undefined,
            assigneePrincipalId: undefined,
            dueDate: '',
            tags: '',
            sprintIds: undefined,
            storyPoints: undefined,
            backlogOrder: undefined,
            branchName: undefined,
          }),
          5,
        ),
      ).toMatchObject({
        description: '',
        assigneeId: null,
        assigneePrincipalId: undefined,
        dueDate: null,
        tags: [],
        storyPoints: null,
        backlogOrder: null,
        branchName: null,
      });
    });
  });

  describe('mergeTasksPreservingLiveFields', () => {
    it('does not let a stale query overwrite an open task inline column change', () => {
      const staleServerTask = createTask({ id: 1, productColumnId: 10, title: 'Original', storyPoints: 3 });
      const currentTask = createTask({ id: 1, productColumnId: 10, title: 'Original', storyPoints: 3 });
      const selectedTask = createTask({ id: 1, productColumnId: 20, title: 'Updated', storyPoints: 8 });

      expect(mergeTasksPreservingLiveFields([staleServerTask], [currentTask], selectedTask)[0]).toMatchObject({
        id: 1,
        productColumnId: 20,
        title: 'Updated',
        storyPoints: 8,
      });
    });

    it('fills planning fields a realtime-created task lacks when the list reload has the same revision', () => {
      const realtimeTask = createTask({
        id: 5,
        revision: '0x0A',
        updatedAt: '2026-12-04T10:00:00Z',
        title: 'Live title',
      });
      const listTask = createTask({
        id: 5,
        revision: '0x0A',
        updatedAt: '2026-12-04T10:00:00Z',
        summaryOnly: true,
        title: 'Live title',
        taskType: 'bug',
        parentTaskId: 9,
        parentTaskTitle: 'Billing',
        openBlockerCount: 2,
      });

      expect(mergeTasksPreservingLiveFields([listTask], [realtimeTask])[0]).toMatchObject({
        id: 5,
        taskType: 'bug',
        parentTaskId: 9,
        parentTaskTitle: 'Billing',
        openBlockerCount: 2,
      });
    });
  });

  describe('realtime task reconciliation', () => {
    it('applies a task detail update to the board copy without dropping live comments', () => {
      const current = createTask({
        id: 1,
        productColumnId: 10,
        updatedAt: '2026-10-05T10:00:00Z',
        comments: [{ id: 1, author: 'Ada', authorId: 1, text: 'Keep me', createdAt: '2026-10-05T10:00:00Z' }],
      });
      const incoming = createTask({
        id: 1,
        productColumnId: 20,
        updatedAt: '2026-10-05T10:01:00Z',
        comments: [],
      });

      expect(mergeRealtimeTaskUpdate(current, incoming)).toMatchObject({
        id: 1,
        productColumnId: 20,
        comments: [{ id: 1, text: 'Keep me' }],
      });
    });

    it('ignores stale out-of-order task updates when updatedAt is older', () => {
      const current = createTask({ id: 1, title: 'Fresh', updatedAt: '2026-10-05T10:05:00Z' });
      const incoming = createTask({ id: 1, title: 'Stale', updatedAt: '2026-10-05T10:04:00Z' });

      expect(isStaleTaskRealtimeUpdate(incoming, current)).toBe(true);
      expect(mergeRealtimeTaskUpdate(current, incoming).title).toBe('Fresh');
    });

    it('adds an unknown TaskUpdated payload so missed creates recover on the next event', () => {
      const incoming = createTask({ id: 99, title: 'Recovered from realtime' });

      expect(mergeRealtimeTaskIntoList([], incoming)).toEqual([incoming]);
    });

    it('deduplicates realtime attachment events by id', () => {
      const attachment = { id: 7, name: 'spec.pdf', url: '/api/cdn/file/7', size: '2 KB', uploadedAt: '2026-10-05' };

      expect(mergeTaskAttachmentsUnique([attachment], [attachment])).toEqual([attachment]);
    });
  });

  describe('mergeTaskCommentsNewestFirst', () => {
    it('deduplicates comments from mutation responses and realtime refreshes', () => {
      const incoming = [
        { id: 11, author: 'Ayse', text: 'Server copy', createdAt: '2026-10-05T11:00:00Z' },
        { id: 12, author: 'Deniz', text: 'Newer', createdAt: '2026-10-05T12:00:00Z' },
      ] as Task['comments'];
      const current = [
        { id: 11, author: 'Ayse', text: 'Local copy', createdAt: '2026-10-05T10:59:00Z' },
      ] as Task['comments'];

      expect(mergeTaskCommentsNewestFirst(incoming, current).map(comment => comment.id)).toEqual([12, 11]);
    });

    it('keeps locally deleted comments filtered out during query refetch', () => {
      const incoming = [
        { id: 11, author: 'Ayse', text: 'Deleted', createdAt: '2026-10-05T11:00:00Z' },
        { id: 12, author: 'Deniz', text: 'Visible', createdAt: '2026-10-05T12:00:00Z' },
      ] as Task['comments'];

      expect(mergeTaskCommentsNewestFirst(incoming, [], new Set([11])).map(comment => comment.id)).toEqual([12]);
    });
  });

  describe('mergeSubtasksUnique', () => {
    it('deduplicates subtask updates by id and applies the latest completion state', () => {
      const current = [
        { id: 5, taskId: 7, title: 'Write tests', isCompleted: false, assignee: '', createdAt: '2026-10-05' },
      ];
      const incoming = [
        { id: 5, taskId: 7, title: 'Write tests', isCompleted: true, assignee: '', createdAt: '2026-10-05' },
      ];

      expect(mergeSubtasksUnique(current, incoming)).toEqual(incoming);
    });
  });

  describe('assignee normalization', () => {
    it('normalizes product user records and filters invalid users', () => {
      expect(
        normalizeProjectUserOptions([
          {
            UserId: 8,
            PrincipalId: 18,
            Name: 'Deniz',
            Surname: 'Kaya',
            Username: 'deniz',
            ProfileImageUrl: 'https://cdn.local/deniz.png',
          },
          {
            UserId: 0,
            PrincipalId: 0,
            Name: 'Invalid',
          },
        ]),
      ).toEqual([
        {
          userId: 8,
          principalId: 18,
          name: 'Deniz Kaya',
          username: 'deniz',
          avatarUrl: 'https://cdn.local/deniz.png',
          profileImageUrl: 'https://cdn.local/deniz.png',
          type: 'USER',
        },
      ]);
    });

    it('normalizes assignable user payloads from both casing styles', () => {
      expect(
        normalizeAssignableEntities({
          Users: [
            {
              id: 9,
              principalId: 19,
              displayName: 'Ayse Kaya',
              username: 'ayse',
            },
          ],
        }),
      ).toEqual({
        users: [
          {
            userId: 9,
            principalId: 19,
            name: 'Ayse Kaya',
            username: 'ayse',
            avatarUrl: null,
            profileImageUrl: null,
            type: 'USER',
          },
        ],
      });
    });
  });

  describe('normalizeTaskGitCommit', () => {
    it('normalizes camelCase commit fields', () => {
      expect(
        normalizeTaskGitCommit({
          sha: 'abcdef',
          shortSha: 'abc',
          title: 'Add delivery board',
          message: 'Add delivery board details',
          authorName: 'Deniz',
          committedDate: '2026-09-26T10:00:00Z',
          webUrl: 'https://gitlab.local/commit/abcdef',
          additions: 12,
          deletions: 4,
          totalChanges: 16,
          pipelineStatus: 'success',
        }),
      ).toEqual({
        sha: 'abcdef',
        shortSha: 'abc',
        title: 'Add delivery board',
        message: 'Add delivery board details',
        authorName: 'Deniz',
        committedDate: '2026-09-26T10:00:00Z',
        webUrl: 'https://gitlab.local/commit/abcdef',
        additions: 12,
        deletions: 4,
        totalChanges: 16,
        pipelineStatus: 'success',
      });
    });

    it('normalizes GitLab-style snake_case commit fields', () => {
      expect(
        normalizeTaskGitCommit({
          id: 42,
          short_id: '2a',
          title: 'Fix sprint filter',
          author_name: 'Ayse',
          committed_date: '2026-09-25T09:00:00Z',
          web_url: 'https://gitlab.local/commit/42',
          stats: {
            additions: 5,
            deletions: 2,
            total: 7,
          },
          last_pipeline: {
            status: 'running',
          },
        }),
      ).toEqual({
        sha: '42',
        shortSha: '2a',
        title: 'Fix sprint filter',
        message: '',
        authorName: 'Ayse',
        committedDate: '2026-09-25T09:00:00Z',
        webUrl: 'https://gitlab.local/commit/42',
        additions: 5,
        deletions: 2,
        totalChanges: 7,
        pipelineStatus: 'running',
      });
    });

    it('defaults missing optional metrics to null and strings to empty values', () => {
      expect(normalizeTaskGitCommit(null)).toEqual({
        sha: '',
        shortSha: '',
        title: '',
        message: '',
        authorName: '',
        committedDate: '',
        webUrl: '',
        additions: null,
        deletions: null,
        totalChanges: null,
        pipelineStatus: null,
      });
    });
  });

  describe('normalizeTaskHistoryEntry', () => {
    it('normalizes camelCase history records', () => {
      expect(
        normalizeTaskHistoryEntry({
          id: 1,
          taskId: 7,
          actionType: 'Updated',
          fieldChanged: 'priority',
          oldValue: 'medium',
          newValue: 'high',
          actorUserId: 12,
          actorName: 'Deniz',
          actorDepartment: 'Engineering',
          notes: 'Priority changed',
          createdAt: '2026-09-26T11:22:33Z',
        }),
      ).toEqual({
        id: 1,
        taskId: 7,
        actionType: 'Updated',
        fieldChanged: 'priority',
        oldValue: 'medium',
        newValue: 'high',
        actorUserId: 12,
        actorName: 'Deniz',
        actorDepartment: 'Engineering',
        notes: 'Priority changed',
        createdAt: '2026-09-26',
      });
    });

    it('normalizes database-style history records and non-array responses', () => {
      expect(
        normalizeTaskHistoryEntries([
          {
            ID: 2,
            Task_ID: 8,
            Action_Type: 'Assigned',
            Field_Changed: 'assignee',
            Old_Value: null,
            New_Value: 'Ayse',
            Actor_User_ID: 14,
            Actor_Name: 'Manager',
            Actor_Department: 'Delivery',
            Notes: null,
            Created_At: '2026-09-25T08:00:00Z',
          },
        ]),
      ).toEqual([
        {
          id: 2,
          taskId: 8,
          actionType: 'Assigned',
          fieldChanged: 'assignee',
          oldValue: null,
          newValue: 'Ayse',
          actorUserId: 14,
          actorName: 'Manager',
          actorDepartment: 'Delivery',
          notes: null,
          createdAt: '2026-09-25',
        },
      ]);

      expect(normalizeTaskHistoryEntries({})).toEqual([]);
    });
  });
});

describe('mergeRealtimeTaskUpdate sprint fields', () => {
  it("keeps the open task's sprint when the update payload only carries sprint ids", () => {
    const current = createTask({
      sprintId: 1,
      sprintName: 'Sprint 1 - QA',
      sprintIds: [1],
      sprints: [{ id: 1, name: 'Sprint 1 - QA' }],
    });
    const incoming = createTask({
      description: 'Yeni açıklama',
      sprintId: null,
      sprintName: null,
      sprintIds: [1],
      sprints: [{ id: 1, name: '' }],
    });
    expect(mergeRealtimeTaskUpdate(current, incoming)).toMatchObject({
      description: 'Yeni açıklama',
      sprintId: 1,
      sprintName: 'Sprint 1 - QA',
      sprints: [{ id: 1, name: 'Sprint 1 - QA' }],
    });
  });

  it('clears the sprint when the payload no longer lists any sprint', () => {
    const current = createTask({
      sprintId: 1,
      sprintName: 'Sprint 1 - QA',
      sprintIds: [1],
      sprints: [{ id: 1, name: 'Sprint 1 - QA' }],
    });
    const incoming = createTask({ sprintId: null, sprintName: null, sprintIds: [], sprints: [] });
    expect(mergeRealtimeTaskUpdate(current, incoming)).toMatchObject({ sprintId: null, sprintName: null, sprints: [] });
  });

  it('follows a move to another sprint', () => {
    const current = createTask({
      sprintId: 1,
      sprintName: 'Sprint 1',
      sprintIds: [1],
      sprints: [{ id: 1, name: 'Sprint 1' }],
    });
    const incoming = createTask({ sprintId: null, sprintName: null, sprintIds: [2], sprints: [{ id: 2, name: '' }] });
    expect(mergeRealtimeTaskUpdate(current, incoming)).toMatchObject({
      sprintId: 2,
      sprintName: null,
      sprints: [{ id: 2, name: '' }],
    });
  });
});
