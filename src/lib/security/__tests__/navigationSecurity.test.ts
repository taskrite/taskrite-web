import { safeHttpUrl } from '../navigationSecurity';
test.each([
  'javascript:fixtureOnly',
  'JaVaScRiPt:fixtureOnly',
  'java\tscript:fixtureOnly',
  'data:text/html,<b>fixture</b>',
  'vbscript:fixtureOnly',
  'https://user:password@example.invalid',
  '',
])('rejects an unsafe navigation target: %s', value => expect(safeHttpUrl(value)).toBeUndefined());
test.each([
  'https://gitlab.example.invalid/group/repo',
  'http://127.0.0.1:8080/path',
  '/api/cdn/files/1',
  '../relative',
  '#heading',
])('preserves supported links: %s', value => expect(safeHttpUrl(value)).toBe(value));
