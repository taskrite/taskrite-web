import { ALL_GITLAB_PERMISSION_KEYS, permissionScopeConfigId } from '../../utils/gitLabPermissions';
import {
  parseGitLabPermissions,
  parseInvitations,
  parseMemberPermissions,
  parseTeamMembers,
} from '../productMemberAdapters';

test('reads team rows in every spelling and binds them to the requested product', () => {
  const members = parseTeamMembers({ members: [{ USER_ID: 4, USERNAME: 'Ada', Mail: 'ada@example.test' }, {}] }, 9, []);
  expect(members[0]).toMatchObject({ id: 1, userId: 4, name: 'Ada', email: 'ada@example.test', productId: 9 });
  expect(members[1].name).toBe('User 2');
  expect(parseTeamMembers(null, 9, [])).toEqual([]);
});

test('an invitation without details counts as pending for the requested product', () => {
  expect(parseInvitations([{ id: 1, invitedEmail: 'ada@example.test' }], 9, [])).toEqual([
    expect.objectContaining({
      productId: 9,
      invitedUserEmail: 'ada@example.test',
      status: 0,
      deliveryStatus: 'pending',
    }),
  ]);
});

test('a missing member permission is not granted', () => {
  expect(parseMemberPermissions({ canDeleteTasks: true, CanManageSprints: true })).toEqual({
    canDeleteTasks: true,
    canManageSprints: true,
    canEditOtherTasks: false,
    canAccessDeliveryControl: false,
    canAssignSupportTickets: false,
  });
});

test('unknown GitLab states are ignored and unmentioned permissions get the fallback', () => {
  const { states, effective } = parseGitLabPermissions(
    {
      permissions: [
        { permission: 'gitlab.mr.view', state: 'Allow' },
        { permission: 'gitlab.mr.merge', state: 'everything' },
      ],
    },
    'deny',
  );
  expect(Object.keys(states)).toEqual(ALL_GITLAB_PERMISSION_KEYS);
  expect(states['gitlab.mr.view']).toBe('allow');
  expect(states['gitlab.mr.merge']).toBe('deny');
  expect(effective).toEqual([]);
});

test('a permission scope is the product default, a repository id or unusable', () => {
  expect(permissionScopeConfigId('product')).toBeNull();
  expect(permissionScopeConfigId('12')).toBe(12);
  expect(permissionScopeConfigId('')).toBeUndefined();
  expect(permissionScopeConfigId('abc')).toBeUndefined();
});
