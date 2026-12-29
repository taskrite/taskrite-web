import { buildTaskAssigneeChange, isTaskUnassigned, taskAssigneeGroupKey, taskAssigneeLabel } from '../taskAssignee';

it('clears every assignment identity and avatar and sends explicit null IDs', () => {
  const { payload, patch } = buildTaskAssigneeChange(null);
  expect(JSON.parse(JSON.stringify(payload))).toEqual({ assignee: '', assigneeId: null, assigneePrincipalId: null });
  const previousTask = {
    assignee: 'Previous owner',
    assigneeId: 1,
    assigneeUserId: 1,
    assigneePrincipalId: 2,
    assigneeAvatarUrl: '/old.png',
    assigneeProfileImageUrl: '/old.png',
  };
  const task = { ...previousTask, ...patch };
  expect(isTaskUnassigned(task)).toBe(true);
  expect(task.assigneeType).toBeNull();
  expect(task.assigneeAvatarUrl).toBeNull();
  expect(task.assigneeProfileImageUrl).toBeNull();
});

it('maps an assignable user to its payload and patch', () => {
  const user = buildTaskAssigneeChange({
    type: 'USER',
    principalId: 7,
    userId: 2,
    name: 'User',
    avatarUrl: '/user.png',
  });
  expect(user.payload).toEqual({ assignee: 'User', assigneeId: 2, assigneePrincipalId: 7 });
  expect(user.patch).toMatchObject({ assigneeUserId: 2, assigneeAvatarUrl: '/user.png' });
});

it.each(['', 'Unknown', 'UNKNOWN', '-', 'Unassigned', 'UNASSIGNED', 'Atanmamış'])(
  'renders %s as Unassigned when no identity exists',
  assignee => {
    expect(isTaskUnassigned({ assignee })).toBe(true);
    expect(taskAssigneeLabel({ assignee }, 'en')).toBe('Unassigned');
    expect(taskAssigneeLabel({ assignee }, 'tr')).toBe('Atanmamış');
  },
);
it('does not label a principal with a missing display name as unassigned', () => {
  expect(isTaskUnassigned({ assignee: '', assigneePrincipalId: 7 })).toBe(false);
  expect(taskAssigneeLabel({ assignee: '', assigneePrincipalId: 7 }, 'en')).toBe('Assigned person');
});

describe('taskAssigneeGroupKey', () => {
  it('keeps two people with the same display name in separate groups', () => {
    const first = taskAssigneeGroupKey({ assignee: 'Ayşe Yılmaz', assigneePrincipalId: 11, assigneeUserId: 4 });
    const second = taskAssigneeGroupKey({ assignee: 'Ayşe Yılmaz', assigneePrincipalId: 12, assigneeUserId: 5 });
    expect(first).not.toEqual(second);
    expect(taskAssigneeGroupKey({ assignee: 'Ayşe Yılmaz', assigneeUserId: 4 })).toBe('user:4');
  });

  it('falls back to the normalised name only for legacy rows without identity and collapses unassigned', () => {
    expect(taskAssigneeGroupKey({ assignee: ' Ayşe ' })).toBe(taskAssigneeGroupKey({ assignee: 'ayşe' }));
    expect(taskAssigneeGroupKey({ assignee: '' })).toBe('none');
  });
});
