import { getCookie, setCookie, deleteCookie, preferenceCookieAttributes, PREFERENCE_COOKIE_DAYS } from '../cookies';

test('HTTPS preferences have Secure and explicit SameSite; HTTP development remains usable', () => {
  expect(preferenceCookieAttributes('https:')).toBe(';path=/;SameSite=Lax;Secure');
  expect(preferenceCookieAttributes('http:')).toBe(';path=/;SameSite=Lax');
});
test('preference writer requests 365 days with a root host-only path and no domain expansion', () => {
  jest.useFakeTimers('modern');
  jest.setSystemTime(new Date('2026-11-06T12:00:00Z'));
  const setter = jest.spyOn(Document.prototype, 'cookie', 'set');
  try {
    expect(PREFERENCE_COOKIE_DAYS).toBe(365);
    setCookie('preferredLanguage', 'tr');
    const header = setter.mock.calls[setter.mock.calls.length - 1][0];
    expect(header).toContain('expires=' + new Date('2027-11-06T12:00:00Z').toUTCString());
    expect(header).toContain(';path=/;SameSite=Lax');
    expect(header).not.toMatch(/;\s*domain=/i);
  } finally {
    setter.mockRestore();
    jest.useRealTimers();
    deleteCookie('preferredLanguage');
  }
});
test('preference cookie creation, reading and deletion keep the existing name and path', () => {
  const setter = jest.spyOn(Document.prototype, 'cookie', 'set');
  setCookie('createBranchFirst', 'true');
  expect(setter).toHaveBeenLastCalledWith(expect.stringContaining(';path=/;SameSite=Lax'));
  expect(getCookie('createBranchFirst')).toBe('true');
  deleteCookie('createBranchFirst');
  expect(setter).toHaveBeenLastCalledWith(expect.stringContaining('Max-Age=0;path=/;SameSite=Lax'));
  expect(getCookie('createBranchFirst')).toBeNull();
  setter.mockRestore();
});
