const originalEnvironment = process.env;

function loadProductionApp(apiBaseUrl: string) {
  process.env = { ...originalEnvironment, NODE_ENV: 'production', VITE_API_BASE_URL: apiBaseUrl };
  jest.resetModules();
  return {
    ...(require('@/config/apiConfig') as typeof import('@/config/apiConfig')),
    ...(require('@/lib/images/profileImageUrl') as typeof import('@/lib/images/profileImageUrl')),
  };
}

afterEach(() => {
  process.env = originalEnvironment;
  jest.resetModules();
});

test('same-origin uses the address the app was opened with, also over plain HTTP', () => {
  const app = loadProductionApp('same-origin');
  expect(app.API_BASE_URL).toBe(window.location.origin);
  expect(app.resolveProfileImageUrl('/uploads/avatars/one.png')).toBe(
    `${window.location.origin}/uploads/avatars/one.png`,
  );
  expect(app.resolveProfileImageUrl('http://other.invalid/one.png')).toBeUndefined();
});

test('a configured address still has to be HTTPS', () => {
  expect(() => loadProductionApp('http://api.example.invalid')).toThrow('must use HTTPS');
});
