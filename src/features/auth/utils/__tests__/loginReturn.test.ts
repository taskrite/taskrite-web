import { loginReturnPath, loginStateFrom } from '../loginReturn';

test('leads back to the page that was asked for, with its query and fragment', () => {
  const state = loginStateFrom({ pathname: '/crm/tasks', search: '?task=12', hash: '#comments' });
  expect(loginReturnPath(state)).toBe('/crm/tasks?task=12#comments');
});

test.each(['//evil.example', '/\\evil.example', 'https://evil.example', 'javascript:alert(1)', '', 7, undefined])(
  'does not leave the app for %j',
  returnTo => expect(loginReturnPath({ returnTo })).toBe('/'),
);

test('opens the start page when nothing was asked for', () => {
  expect(loginReturnPath(null)).toBe('/');
  expect(loginReturnPath({ emailVerified: true })).toBe('/');
});
