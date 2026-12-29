import { readTaskApiJson, TaskApiError } from '../apiResult';
import {
  activateSprint,
  addTaskAttachment,
  completeSprint,
  createSprint,
  createTask,
  createTaskBranch,
  createTaskSubTask,
  deleteTask,
  deleteTaskAttachment,
  deleteTaskSubTask,
  fetchSprintsForProduct,
  fetchTasksBySprint,
  fetchTasksForProduct,
  getTaskAssignableAssignees,
  getTaskDetail,
  getTaskGitCommits,
  getTaskHistory,
  getTaskNote,
  getTaskSubTasks,
  saveTaskNote,
  updateTask,
  updateTaskAssignee,
  updateTaskColumn,
  updateTaskSprint,
  updateTaskSprints,
  updateTaskSubTask,
} from '../taskApi';
import { authFetch } from '@/lib/api/apiClient';

jest.mock('@/lib/api/apiClient', () => ({
  authFetch: jest.fn(),
}));

describe('task api result helpers', () => {
  beforeEach(() => {
    jest.mocked(authFetch).mockReset();
  });

  it('ignores untrusted backend prose for failed JSON responses', async () => {
    const response = new Response(JSON.stringify({ message: 'Backend says no' }), {
      status: 400,
      headers: { 'content-type': 'application/json' },
    });

    await expect(readTaskApiJson(response, 'Fallback')).rejects.toMatchObject({
      status: 400,
      safeMessage: 'The request could not be validated. Check the information you entered.',
    });
  });

  it('falls back to a safe message when the error body is empty', async () => {
    const response = new Response('', { status: 500 });

    await expect(readTaskApiJson(response, 'Fallback')).rejects.toBeInstanceOf(TaskApiError);
    await expect(readTaskApiJson(response, 'Fallback')).rejects.toMatchObject({
      safeMessage: 'The server could not complete the action. Please try again later.',
    });
  });

  it('normalizes task note GET responses from backend casing', async () => {
    jest.mocked(authFetch).mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          Id: 5,
          TaskId: 7,
          Note: 'Keep release checklist here',
          CreatedAt: '2026-10-05T10:00:00Z',
          UpdatedAt: null,
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      ),
    );

    await expect(getTaskNote(7)).resolves.toEqual({
      id: 5,
      taskId: 7,
      note: 'Keep release checklist here',
      createdAt: '2026-10-05T10:00:00Z',
      updatedAt: null,
    });
  });

  it('saves task notes through the centralized task API helper', async () => {
    jest.mocked(authFetch).mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          id: 9,
          taskId: 7,
          note: 'Saved note',
          createdAt: null,
          updatedAt: '2026-10-05T11:00:00Z',
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      ),
    );

    await expect(saveTaskNote(7, { note: 'Saved note' })).resolves.toMatchObject({
      id: 9,
      taskId: 7,
      note: 'Saved note',
    });
    expect(authFetch).toHaveBeenCalledWith(expect.stringContaining('/api/tasks/7/note'), {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ note: 'Saved note' }),
    });
  });

  it('normalizes task subtask list responses', async () => {
    jest.mocked(authFetch).mockResolvedValueOnce(
      new Response(
        JSON.stringify([
          {
            Id: 3,
            TaskId: 7,
            Title: 'QA',
            IsCompleted: true,
            Assignee: 'Ada',
            AssigneeId: 4,
            CreatedAt: '2026-10-05T10:00:00Z',
            CompletedAt: '2026-10-05T10:30:00Z',
          },
        ]),
        { status: 200, headers: { 'content-type': 'application/json' } },
      ),
    );

    await expect(getTaskSubTasks(7)).resolves.toEqual([
      expect.objectContaining({
        id: 3,
        taskId: 7,
        title: 'QA',
        isCompleted: true,
        assignee: 'Ada',
        assigneeId: 4,
      }),
    ]);
  });

  it('loads task detail through the centralized task API helper', async () => {
    jest.mocked(authFetch).mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          Id: 7,
          ProductId: 12,
          Title: 'Fix realtime drift',
          Description: 'Keep selected task fresh',
          ProductColumnId: 3,
          Priority: 'high',
          Assignee: 'Ada Lovelace',
          AssigneePrincipalId: 40,
          AssigneeType: 'USER',
          AssigneeUserId: 4,
          DueDate: '2026-10-05T00:00:00',
          CreatedAt: '2026-10-01T09:00:00',
          Tags: '["realtime"]',
          SprintId: 33,
          SprintName: 'October hardening',
          SprintIds: [33, 34],
          Sprints: [{ Id: 33, Name: 'October hardening', IsCurrent: true }],
          StoryPoints: 8,
          BranchName: '7-fix-realtime-drift',
          Comments: [{ Id: 10, Author: 'Ada', Text: 'Ready', CreatedAt: '2026-10-05T12:00:00' }],
          Attachments: [
            { Id: 20, Name: 'spec.pdf', Url: '/cdn/spec.pdf', Size: '10 KB', UploadedAt: '2026-10-05T12:30:00' },
          ],
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      ),
    );

    await expect(getTaskDetail(7)).resolves.toEqual(
      expect.objectContaining({
        id: 7,
        productId: 12,
        title: 'Fix realtime drift',
        productColumnId: 3,
        priority: 'high',
        assignee: 'Ada Lovelace',
        sprintId: 33,
        sprintIds: [33, 34],
        storyPoints: 8,
        branchName: '7-fix-realtime-drift',
        comments: [expect.objectContaining({ id: 10, text: 'Ready' })],
        attachments: [expect.objectContaining({ id: 20, name: 'spec.pdf' })],
      }),
    );
    expect(authFetch).toHaveBeenCalledWith(expect.stringContaining('/api/tasks/7'));
    expect(authFetch).not.toHaveBeenCalledWith(expect.stringContaining('productId='));
  });

  it('loads product task lists through the centralized task API helper', async () => {
    jest.mocked(authFetch).mockResolvedValueOnce(
      new Response(
        JSON.stringify([
          {
            Id: 7,
            ProductId: 12,
            Title: 'Fix realtime drift',
            SprintIds: [33],
            Sprints: [{ Id: 33, Name: 'October hardening', IsCurrent: true }],
            Comments: [{ Id: 10, Author: 'Ada', Text: 'Ready', CreatedAt: '2026-10-05T12:00:00' }],
            Attachments: [
              { Id: 20, Name: 'spec.pdf', Url: '/cdn/spec.pdf', Size: '10 KB', UploadedAt: '2026-10-05T12:30:00' },
            ],
          },
        ]),
        { status: 200, headers: { 'content-type': 'application/json' } },
      ),
    );

    await expect(fetchTasksForProduct(12, { currentSprintOnly: true })).resolves.toEqual([
      expect.objectContaining({
        id: 7,
        productId: 12,
        title: 'Fix realtime drift',
        sprintIds: [33],
        comments: [expect.objectContaining({ id: 10, text: 'Ready' })],
        attachments: [expect.objectContaining({ id: 20, name: 'spec.pdf' })],
      }),
    ]);
    expect(authFetch).toHaveBeenCalledWith(expect.stringContaining('/api/tasks'));
    expect(authFetch).toHaveBeenCalledWith(expect.stringContaining('productId=12'));
    expect(authFetch).toHaveBeenCalledWith(expect.stringContaining('currentSprintOnly=true'));
  });

  it('creates tasks through the centralized task API helper', async () => {
    jest.mocked(authFetch).mockResolvedValueOnce(
      new Response(JSON.stringify({ id: 42, message: 'Task created' }), {
        status: 201,
        headers: { 'content-type': 'application/json' },
      }),
    );

    const payload = {
      productId: 12,
      title: 'Add command service',
      description: '',
      productColumnId: 3,
      priority: 'high',
      assignee: 'Ada Lovelace',
      assigneeId: 4,
      assigneePrincipalId: 40,
      dueDate: null,
      tags: [],
      sprintIds: [33],
      storyPoints: null,
      backlogOrder: null,
    };

    await expect(createTask(payload)).resolves.toMatchObject({ id: 42 });
    expect(authFetch).toHaveBeenCalledWith(expect.stringContaining('/api/tasks'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  });

  it('deletes tasks through the centralized task API helper', async () => {
    jest.mocked(authFetch).mockResolvedValueOnce(
      new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    );

    await expect(deleteTask(42)).resolves.toBeUndefined();
    expect(authFetch).toHaveBeenCalledWith(expect.stringContaining('/api/tasks/42'), {
      method: 'DELETE',
    });
    expect(authFetch).not.toHaveBeenCalledWith(expect.stringContaining('productId='), expect.anything());
  });

  it('updates tasks through the centralized generic task API helper', async () => {
    jest.mocked(authFetch).mockResolvedValueOnce(
      new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    );

    const payload = {
      productId: 12,
      title: 'Update generic flow',
      description: 'Full object PUT',
      productColumnId: 3,
      priority: 'medium' as const,
      assignee: 'Ada Lovelace',
      assigneeId: 4,
      assigneePrincipalId: 40,
      dueDate: null,
      tags: [],
      sprintIds: [33, 34],
      storyPoints: null,
      backlogOrder: null,
      branchName: 'feature/generic-update',
    };

    await expect(updateTask(42, payload)).resolves.toBeUndefined();
    expect(authFetch).toHaveBeenCalledWith(expect.stringContaining('/api/tasks/42'), {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  });

  it('uses standardized task API errors for generic update failures', async () => {
    jest.mocked(authFetch).mockResolvedValueOnce(
      new Response(JSON.stringify({ message: 'Gecersiz sprint secimi' }), {
        status: 400,
        headers: { 'content-type': 'application/json' },
      }),
    );

    await expect(
      updateTask(42, {
        productId: 12,
        title: 'Bad sprint',
        description: '',
        productColumnId: 3,
        priority: 'medium',
        assignee: 'Ada Lovelace',
        assigneeId: 4,
        assigneePrincipalId: 40,
        dueDate: null,
        tags: [],
        sprintIds: [999],
        storyPoints: null,
        backlogOrder: null,
        branchName: null,
      }),
    ).rejects.toMatchObject({
      status: 400,
      safeMessage: 'The request could not be validated. Check the information you entered.',
    });
  });

  it('uses standardized task API errors for create and delete failures', async () => {
    jest
      .mocked(authFetch)
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ message: 'Gecersiz kolon secimi' }), {
          status: 400,
          headers: { 'content-type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ message: 'Task silinemedi' }), {
          status: 403,
          headers: { 'content-type': 'application/json' },
        }),
      );

    await expect(
      createTask({
        productId: 12,
        title: 'Bad task',
        productColumnId: 999,
        assignee: 'Ada Lovelace',
        assigneeId: 4,
        tags: [],
      }),
    ).rejects.toMatchObject({
      status: 400,
      safeMessage: 'The request could not be validated. Check the information you entered.',
    });

    await expect(deleteTask(42)).rejects.toMatchObject({
      status: 403,
      safeMessage: "You don't have permission to delete this task.",
    });
  });

  it('normalizes paged sprint task responses through the centralized task API helper', async () => {
    jest.mocked(authFetch).mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          items: [
            {
              Id: 7,
              ProductId: 12,
              Title: 'Fix realtime drift',
              SprintId: 33,
              SprintName: 'October hardening',
              StoryPoints: 8,
            },
          ],
          page: 2,
          pageSize: 50,
          totalCount: 75,
          totalPages: 2,
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      ),
    );

    await expect(fetchTasksBySprint(12, 33, { page: 2, pageSize: 50 })).resolves.toEqual({
      items: [
        expect.objectContaining({
          id: 7,
          productId: 12,
          title: 'Fix realtime drift',
          sprintId: 33,
          sprintName: 'October hardening',
          storyPoints: 8,
        }),
      ],
      page: 2,
      pageSize: 50,
      totalCount: 75,
      totalPages: 2,
    });
    expect(authFetch).toHaveBeenCalledWith(expect.stringContaining('/api/tasks/by-sprint'));
    expect(authFetch).toHaveBeenCalledWith(expect.stringContaining('productId=12'));
    expect(authFetch).toHaveBeenCalledWith(expect.stringContaining('sprintId=33'));
    expect(authFetch).toHaveBeenCalledWith(expect.stringContaining('page=2'));
    expect(authFetch).toHaveBeenCalledWith(expect.stringContaining('pageSize=50'));
  });

  it('updates task sprint assignments through the centralized task API helper', async () => {
    jest.mocked(authFetch).mockResolvedValueOnce(
      new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    );

    await expect(updateTaskSprints(7, { sprintIds: [34, 33], expectedSprintRevision: 0 })).resolves.toBeUndefined();
    expect(authFetch).toHaveBeenCalledWith(expect.stringContaining('/api/tasks/7/sprints'), {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sprintIds: [34, 33], expectedSprintRevision: 0 }),
    });
  });

  it('sends empty sprint assignments for backlog moves', async () => {
    jest.mocked(authFetch).mockResolvedValueOnce(
      new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    );

    await expect(updateTaskSprints(7, { sprintIds: [], expectedSprintRevision: 0 })).resolves.toBeUndefined();
    expect(authFetch).toHaveBeenCalledWith(
      expect.stringContaining('/api/tasks/7/sprints'),
      expect.objectContaining({
        body: JSON.stringify({ sprintIds: [], expectedSprintRevision: 0 }),
      }),
    );
  });

  it('preserves the legacy single-sprint assignment endpoint helper', async () => {
    jest.mocked(authFetch).mockResolvedValueOnce(
      new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    );

    await expect(updateTaskSprint(7, { sprintId: null, expectedSprintRevision: 0 })).resolves.toBeUndefined();
    expect(authFetch).toHaveBeenCalledWith(expect.stringContaining('/api/tasks/7/sprint'), {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sprintId: null, expectedSprintRevision: 0 }),
    });
  });

  it('uses standardized task API errors for sprint assignment failures', async () => {
    jest.mocked(authFetch).mockResolvedValueOnce(
      new Response(JSON.stringify({ message: 'Geçersiz sprint seçimi' }), {
        status: 400,
        headers: { 'content-type': 'application/json' },
      }),
    );

    await expect(updateTaskSprints(7, { sprintIds: [99], expectedSprintRevision: 0 })).rejects.toMatchObject({
      status: 400,
      safeMessage: 'The request could not be validated. Check the information you entered.',
    });
  });

  it('surfaces stale sprint revision conflicts', async () => {
    jest.mocked(authFetch).mockResolvedValueOnce(
      new Response(JSON.stringify({ message: 'Sprint üyeliği değişti' }), {
        status: 409,
        headers: { 'content-type': 'application/json' },
      }),
    );

    await expect(updateTaskSprints(7, { sprintIds: [33], expectedSprintRevision: 4 })).rejects.toMatchObject({
      status: 409,
      safeMessage: 'This action conflicts with the current state. Check the latest information before retrying.',
    });
  });

  it('updates task columns through the centralized task API helper', async () => {
    jest.mocked(authFetch).mockResolvedValueOnce(
      new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    );

    await expect(updateTaskColumn(7, { productColumnId: 4 })).resolves.toBeUndefined();
    expect(authFetch).toHaveBeenCalledWith(expect.stringContaining('/api/tasks/7/column'), {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ productColumnId: 4 }),
    });
  });

  it('updates task assignees through the centralized task API helper', async () => {
    jest.mocked(authFetch).mockResolvedValueOnce(
      new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    );

    await expect(
      updateTaskAssignee(7, {
        assignee: 'Ada Lovelace',
        assigneeId: 4,
        assigneePrincipalId: 40,
      }),
    ).resolves.toBeUndefined();
    expect(authFetch).toHaveBeenCalledWith(expect.stringContaining('/api/tasks/7/assignee'), {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        assignee: 'Ada Lovelace',
        assigneeId: 4,
        assigneePrincipalId: 40,
      }),
    });
  });

  it('serializes explicit null identities when clearing an assignee', async () => {
    jest.mocked(authFetch).mockResolvedValueOnce(
      new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    );
    await updateTaskAssignee(7, { assignee: '', assigneeId: null, assigneePrincipalId: null, expectedRevision: '12' });
    expect(authFetch).toHaveBeenCalledWith(
      expect.stringContaining('/api/tasks/7/assignee'),
      expect.objectContaining({
        method: 'PUT',
        body: JSON.stringify({ assignee: '', assigneeId: null, assigneePrincipalId: null, expectedRevision: '12' }),
      }),
    );
  });

  it('uses standardized task API errors for field mutation failures', async () => {
    jest.mocked(authFetch).mockResolvedValueOnce(
      new Response(JSON.stringify({ message: 'Gecersiz kolon secimi' }), {
        status: 400,
        headers: { 'content-type': 'application/json' },
      }),
    );

    await expect(updateTaskColumn(7, { productColumnId: 99 })).rejects.toMatchObject({
      status: 400,
      safeMessage: 'The request could not be validated. Check the information you entered.',
    });
  });

  it('routes legacy task attachment metadata mutations through centralized task API helpers', async () => {
    jest
      .mocked(authFetch)
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ id: 20 }), { status: 200, headers: { 'content-type': 'application/json' } }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ success: true }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
      );

    await expect(
      addTaskAttachment(7, { name: 'spec.pdf', url: '/files/spec.pdf', size: '10 KB' }),
    ).resolves.toMatchObject({ id: 20 });
    await expect(deleteTaskAttachment(7, 20)).resolves.toBeUndefined();

    expect(authFetch).toHaveBeenNthCalledWith(1, expect.stringContaining('/api/tasks/7/attachments'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'spec.pdf', url: '/files/spec.pdf', size: '10 KB' }),
    });
    expect(authFetch).toHaveBeenNthCalledWith(2, expect.stringContaining('/api/tasks/7/attachments/20'), {
      method: 'DELETE',
    });
  });

  it('uses standardized task API errors for task attachment metadata failures', async () => {
    jest.mocked(authFetch).mockResolvedValueOnce(
      new Response(JSON.stringify({ message: 'Dosya bulunamadi' }), {
        status: 404,
        headers: { 'content-type': 'application/json' },
      }),
    );

    await expect(deleteTaskAttachment(7, 99)).rejects.toMatchObject({
      status: 404,
      safeMessage: 'The resource was not found or is not accessible.',
    });
  });

  it('routes subtask mutations through centralized task API helpers', async () => {
    jest
      .mocked(authFetch)
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ id: 11, message: 'ok' }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ success: true }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ success: true }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
      );

    await expect(createTaskSubTask(7, { title: 'Write tests', assignee: '' })).resolves.toMatchObject({ id: 11 });
    await expect(updateTaskSubTask(7, 11, { title: 'Write tests', isCompleted: true })).resolves.toBeUndefined();
    await expect(deleteTaskSubTask(7, 11)).resolves.toBeUndefined();

    expect(authFetch).toHaveBeenNthCalledWith(
      1,
      expect.stringContaining('/api/tasks/7/subtasks'),
      expect.objectContaining({ method: 'POST' }),
    );
    expect(authFetch).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining('/api/tasks/7/subtasks/11'),
      expect.objectContaining({ method: 'PUT' }),
    );
    expect(authFetch).toHaveBeenNthCalledWith(3, expect.stringContaining('/api/tasks/7/subtasks/11'), {
      method: 'DELETE',
    });
  });

  it('routes task GitLab branch creation through the centralized task API helper', async () => {
    jest.mocked(authFetch).mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          taskId: 7,
          branchName: '7-fix-realtime-drift',
          remoteBranchCreated: true,
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      ),
    );

    const payload = {
      taskId: 7,
      productId: 12,
      branchName: '7-fix-realtime-drift',
      gitLabConfigId: 3,
      gitLabProjectId: 'taskrite/api',
    };

    await expect(createTaskBranch(payload)).resolves.toMatchObject({
      taskId: 7,
      branchName: '7-fix-realtime-drift',
      remoteBranchCreated: true,
    });
    expect(authFetch).toHaveBeenCalledWith(expect.stringContaining('/api/tasks/branch'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  });

  it('loads task GitLab commits through the centralized task API helper', async () => {
    jest.mocked(authFetch).mockResolvedValueOnce(
      new Response(JSON.stringify([{ sha: 'abc123', title: 'Fix realtime drift' }]), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    );

    await expect(getTaskGitCommits(7)).resolves.toEqual([
      expect.objectContaining({ sha: 'abc123', title: 'Fix realtime drift' }),
    ]);
    expect(authFetch).toHaveBeenCalledWith(expect.stringContaining('/api/tasks/7/git/commits'));
  });

  it('returns an empty commit list for missing task GitLab commit endpoints', async () => {
    jest.mocked(authFetch).mockResolvedValueOnce(new Response('', { status: 404 }));

    await expect(getTaskGitCommits(7)).resolves.toEqual([]);
  });

  it('normalizes task history responses through the centralized task API helper', async () => {
    jest.mocked(authFetch).mockResolvedValueOnce(
      new Response(
        JSON.stringify([
          {
            ID: 21,
            Task_ID: 7,
            Action_Type: 'Field Updated',
            Field_Changed: 'Priority',
            Old_Value: 'medium',
            New_Value: 'high',
            Actor_User_ID: 4,
            Actor_Name: 'Ada Lovelace',
            Actor_Department: 'Engineering',
            Notes: 'Priority changed',
            Created_At: '2026-10-05T12:00:00Z',
          },
        ]),
        { status: 200, headers: { 'content-type': 'application/json' } },
      ),
    );

    await expect(getTaskHistory(7)).resolves.toEqual([
      expect.objectContaining({
        id: 21,
        taskId: 7,
        actionType: 'Field Updated',
        fieldChanged: 'Priority',
        oldValue: 'medium',
        newValue: 'high',
        actorName: 'Ada Lovelace',
        notes: 'Priority changed',
        createdAt: '2026-10-05',
      }),
    ]);
    expect(authFetch).toHaveBeenCalledWith(expect.stringContaining('/api/tasks/7/history'));
  });

  it('normalizes assignable assignees through the centralized task API helper', async () => {
    jest.mocked(authFetch).mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          Users: [
            {
              UserId: 4,
              PrincipalId: 40,
              Name: 'Ada Lovelace',
              Username: 'ada',
              AvatarUrl: '/ada.png',
              Role: 'Developer',
            },
          ],
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      ),
    );

    await expect(getTaskAssignableAssignees(12)).resolves.toEqual({
      users: [
        expect.objectContaining({
          userId: 4,
          principalId: 40,
          name: 'Ada Lovelace',
          username: 'ada',
          avatarUrl: '/ada.png',
          type: 'USER',
        }),
      ],
    });
    expect(authFetch).toHaveBeenCalledWith(expect.stringContaining('/api/tasks/assignees'));
    expect(authFetch).toHaveBeenCalledWith(expect.stringContaining('productId=12'));
  });

  it('normalizes paged sprint responses through the centralized task API helper', async () => {
    jest.mocked(authFetch).mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          Items: [
            {
              Id: 33,
              ProductId: 12,
              Name: 'October hardening',
              Goal: 'Stabilize realtime',
              Status: 'active',
              StartDate: '2026-10-01T00:00:00',
              EndDate: '2026-10-15T00:00:00',
              CapacityPoints: 21,
              CreatedAt: '2026-09-30T12:00:00',
            },
          ],
          Page: 2,
          PageSize: 5,
          TotalCount: 12,
          TotalPages: 3,
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      ),
    );

    await expect(fetchSprintsForProduct(12, { page: 2, pageSize: 5 })).resolves.toEqual({
      items: [
        expect.objectContaining({
          id: 33,
          productId: 12,
          name: 'October hardening',
          goal: 'Stabilize realtime',
          status: 'active',
          startDate: '2026-10-01',
          endDate: '2026-10-15',
          capacityPoints: 21,
          targetStoryPoints: 21,
          createdAt: '2026-09-30',
        }),
      ],
      page: 2,
      pageSize: 5,
      totalCount: 12,
      totalPages: 3,
    });
    expect(authFetch).toHaveBeenCalledWith(expect.stringContaining('/api/tasks/sprints'));
    expect(authFetch).toHaveBeenCalledWith(expect.stringContaining('productId=12'));
    expect(authFetch).toHaveBeenCalledWith(expect.stringContaining('page=2'));
    expect(authFetch).toHaveBeenCalledWith(expect.stringContaining('pageSize=5'));
  });

  it('routes sprint lifecycle mutations through centralized task API helpers', async () => {
    jest
      .mocked(authFetch)
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ id: 44, message: 'Sprint oluşturuldu' }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ success: true }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ success: true }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
      );

    await expect(
      createSprint({
        productId: 12,
        name: 'October hardening',
        goal: 'Stabilize realtime',
        durationWeeks: 2,
        endDate: '2026-10-15',
        capacityPoints: 21,
      }),
    ).resolves.toMatchObject({ id: 44 });
    await expect(activateSprint(44)).resolves.toBeUndefined();
    await expect(completeSprint(44, { sendReportEmail: true })).resolves.toBeUndefined();

    expect(authFetch).toHaveBeenNthCalledWith(1, expect.stringContaining('/api/tasks/sprints'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        productId: 12,
        name: 'October hardening',
        goal: 'Stabilize realtime',
        durationWeeks: 2,
        endDate: '2026-10-15',
        capacityPoints: 21,
      }),
    });
    expect(authFetch).toHaveBeenNthCalledWith(2, expect.stringContaining('/api/tasks/sprints/44/activate'), {
      method: 'POST',
    });
    expect(authFetch).toHaveBeenNthCalledWith(3, expect.stringContaining('/api/tasks/sprints/44/complete'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sendReportEmail: true }),
    });
  });
});
