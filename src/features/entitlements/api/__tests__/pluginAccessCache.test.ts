import { authGet } from '@/lib/api/apiClient';
import {
  getCachedPluginAccessSnapshot,
  invalidatePluginAccessSnapshot,
  loadPluginAccessSnapshot,
} from '../pluginAccessCache';

jest.mock('@/lib/api/apiClient', () => ({ authGet: jest.fn() }));

test('invalidated permission response is rejected even when JSON arrives after the scope changes', async () => {
  invalidatePluginAccessSnapshot();
  let finish!: (value: unknown) => void;
  let markReading!: () => void;
  const reading = new Promise<void>(resolve => {
    markReading = resolve;
  });
  const payload = new Promise(resolve => {
    finish = resolve;
  });
  (authGet as jest.Mock).mockResolvedValueOnce({
    ok: true,
    json: () => {
      markReading();
      return payload;
    },
  });
  const pending = loadPluginAccessSnapshot();
  const rejected = expect(pending).rejects.toMatchObject({ name: 'AbortError' });
  await reading;
  invalidatePluginAccessSnapshot();
  finish({ features: [{ featureKey: 'private-feature', isEnabled: true }] });
  await rejected;
  expect(getCachedPluginAccessSnapshot()).toBeNull();
});

test('customer ticket access is read from the account entitlements', async () => {
  invalidatePluginAccessSnapshot();
  (authGet as jest.Mock).mockReset().mockResolvedValueOnce({
    ok: true,
    json: async () => ({ features: [{ featureKey: 'Customer_Ticket', isEnabled: true }, { featureKey: ' ' }] }),
  });
  const snapshot = await loadPluginAccessSnapshot();
  expect(authGet).toHaveBeenCalledTimes(1);
  expect(snapshot.accessItems).toEqual([{ featureKey: 'Customer_Ticket', isEnabled: true }]);
});
