import { removeLegacyScreenLockState } from '../removeLegacyScreenLockState';

const retiredKeys = ['app_locked', 'app_lock_token', 'app_last_activity', 'app_lock_tamper_count'];
beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});
afterEach(() => jest.restoreAllMocks());

test('startup deletes only retired lock keys in both stores without reading or writing values', () => {
  for (const store of [localStorage, sessionStorage]) {
    for (const key of retiredKeys) store.setItem(key, 'obsolete');
    for (const key of ['auth_tokens', 'theme', 'selectedProduct', 'workspace_experience_mode_1', 'admin_auth_token'])
      store.setItem(key, 'keep');
  }
  const read = jest.spyOn(Storage.prototype, 'getItem');
  const write = jest.spyOn(Storage.prototype, 'setItem');
  removeLegacyScreenLockState();
  expect(read).not.toHaveBeenCalled();
  expect(write).not.toHaveBeenCalled();
  jest.restoreAllMocks();
  for (const store of [localStorage, sessionStorage]) {
    for (const key of retiredKeys) expect(store.getItem(key)).toBeNull();
    for (const key of ['auth_tokens', 'theme', 'selectedProduct', 'workspace_experience_mode_1', 'admin_auth_token'])
      expect(store.getItem(key)).toBe('keep');
  }
  expect(() => removeLegacyScreenLockState()).not.toThrow(); // safe on later boot/F5
});

test('a failing removal does not abort remaining keys or the other store', () => {
  const original = Storage.prototype.removeItem;
  const calls: string[] = [];
  jest.spyOn(Storage.prototype, 'removeItem').mockImplementation(function (this: Storage, key: string) {
    calls.push(key);
    if (this === localStorage && key === 'app_locked') throw new Error('Restricted storage');
    original.call(this, key);
  });
  expect(() => removeLegacyScreenLockState()).not.toThrow();
  expect(calls).toHaveLength(8);
});

test('unavailable localStorage and sessionStorage getters cannot break startup', () => {
  jest.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
    throw new Error('Restricted');
  });
  jest.spyOn(window, 'sessionStorage', 'get').mockImplementation(() => {
    throw new Error('Restricted');
  });
  expect(() => removeLegacyScreenLockState()).not.toThrow();
});

test('real entry point runs cleanup before React renders and no lock modules remain wired', () => {
  const fs = require('fs');
  const entry = fs.readFileSync('src/index.tsx', 'utf8');
  expect(entry.indexOf('removeLegacyScreenLockState();')).toBeGreaterThan(-1);
  expect(entry.indexOf('removeLegacyScreenLockState();')).toBeLessThan(entry.indexOf('ReactDOM.createRoot'));
  const names = fs.readdirSync('src', { recursive: true }).map((file: unknown) => String(file).split(/[\\/]/).pop());
  expect(names).toContain('App.tsx');
  expect(names).not.toContain('LockContext.tsx');
  expect(names).not.toContain('LockScreen.tsx');
  expect(fs.readFileSync('src/app/App.tsx', 'utf8')).not.toMatch(/LockProvider|LockScreen|useLock/);
});
