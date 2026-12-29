import { extractTeamMembers } from '../deskModel';

describe('extractTeamMembers', () => {
  it('shows the name that the product team endpoint sends, not the e-mail address', () => {
    const members = extractTeamMembers({
      members: [{ userId: 5, userName: 'Elena Vasquez', email: 'elena@example.com' }],
    });

    expect(members).toEqual([expect.objectContaining({ userId: 5, name: 'Elena Vasquez' })]);
  });

  it('falls back to the e-mail address when there is no name', () => {
    expect(extractTeamMembers({ members: [{ userId: 5, email: 'elena@example.com' }] })[0].name).toBe(
      'elena@example.com',
    );
  });
});
