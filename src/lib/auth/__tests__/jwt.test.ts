import { readJwtExpiry, readJwtSubject } from '../jwt';

const token = (claims: Record<string, unknown>) =>
  `h.${btoa(JSON.stringify(claims)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}.s`;

it('reads the expiry in milliseconds', () => {
  expect(readJwtExpiry(token({ exp: 12 }))).toBe(12000);
  expect(readJwtExpiry(token({ exp: 'soon' }))).toBeNull();
  expect(readJwtExpiry('broken')).toBeNull();
});

it('tells a token without a subject from an unreadable one', () => {
  expect(readJwtSubject(token({ nameid: 7, sub: 8 }))).toBe('7');
  expect(readJwtSubject(token({ sub: 8 }))).toBe('8');
  expect(readJwtSubject(token({}))).toBe('');
  expect(readJwtSubject('broken')).toBeNull();
});
