import { buildUserFromToken, isSameUser } from '../authUser';

const token = (claims: Record<string, unknown>) =>
  `h.${btoa(JSON.stringify(claims)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}.s`;
const soon = Math.floor(Date.now() / 1000) + 600;

describe('buildUserFromToken', () => {
  it('reads the person from the claims and adds the profile', () => {
    expect(
      buildUserFromToken(
        token({
          'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/nameidentifier': '7',
          'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/name': 'ada',
          'http://schemas.microsoft.com/ws/2008/06/identity/claims/role': 'admin',
          exp: soon,
        }),
        { name: 'Ada' },
      ),
    ).toEqual({ userId: 7, username: 'ada', role: 'admin', name: 'Ada', email: undefined });
  });

  it('reads the role from the claim name the API writes', () => {
    const roleClaim = 'http://schemas.microsoft.com/ws/2008/06/identity/claims/role';
    expect(buildUserFromToken(token({ [roleClaim]: 'admin', exp: soon }), {})).toMatchObject({ role: 'admin' });
    expect(buildUserFromToken(token({ [roleClaim]: 'user', exp: soon }), {})).toMatchObject({ role: 'user' });
  });

  it('gives an unknown role the least rights', () => {
    expect(buildUserFromToken(token({ role: 'root', exp: soon }), {})).toMatchObject({
      userId: 0,
      username: 'Unknown',
      role: 'user',
    });
  });

  it('rejects expired and unreadable tokens', () => {
    expect(buildUserFromToken(token({ nameid: '7', exp: 1 }), {})).toBeNull();
    expect(buildUserFromToken('not-a-token', {})).toBeNull();
  });
});

it('compares users by every visible field', () => {
  const user = { userId: 7, username: 'ada', role: 'user' as const };
  expect(isSameUser(user, { ...user })).toBe(true);
  expect(isSameUser(user, { ...user, name: 'Ada' })).toBe(false);
});
