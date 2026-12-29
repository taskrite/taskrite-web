import { canAssignTickets } from '../assignPermission';

const team = { members: [{ userId: 7, roleName: 'Developer' }, null, { USER_ID: '8', ROLE_NAME: 'Product Manager' }] };

test('the explicit permission is enough, in either spelling', () => {
  expect(canAssignTickets({ canAssignSupportTickets: true }, null, 7)).toBe(true);
  expect(canAssignTickets({ CanAssignSupportTickets: true }, null, 7)).toBe(true);
});

test('otherwise the product role of this user decides', () => {
  expect(canAssignTickets(null, team, 7)).toBe(false);
  expect(canAssignTickets({ canAssignSupportTickets: false }, team, 8)).toBe(true);
  expect(canAssignTickets(null, team.members, 8)).toBe(true);
  expect(canAssignTickets(null, team, 9)).toBe(false);
  expect(canAssignTickets(null, null, 7)).toBe(false);
});
