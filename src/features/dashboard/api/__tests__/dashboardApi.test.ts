import { authFetch } from '@/lib/api/apiClient';
import {
  fetchCurrentDashboardContext,
  fetchDashboardDataByProduct,
  saveDashboardWidgetPreferences,
} from '../dashboardApi';
import { normalizeDashboardDepartment } from '../dashboardPayload';

jest.mock('@/lib/api/apiClient', () => ({ authFetch: jest.fn() }));
const fetchMock = authFetch as jest.Mock;
beforeEach(() => fetchMock.mockReset());

test('does not turn a denied context request into frontend widget entitlements', async () => {
  fetchMock.mockResolvedValue({ ok: false, status: 403 });
  await expect(fetchCurrentDashboardContext(42)).rejects.toThrow('Dashboard context');
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

test('only the structured authorized context can unlock the early Dashboard shell', async () => {
  fetchMock.mockResolvedValueOnce({
    ok: true,
    status: 200,
    json: async () => ({ activeDepartment: { id: 2 }, permissions: [] }),
  });
  expect((await fetchCurrentDashboardContext(42)).authorizationConfirmed).toBe(true);
  fetchMock.mockResolvedValueOnce({
    ok: true,
    status: 200,
    json: async () => ({ activeDepartment: [], permissions: [] }),
  });
  expect((await fetchCurrentDashboardContext(42)).authorizationConfirmed).toBe(false);
  fetchMock.mockResolvedValueOnce({ ok: false, status: 404 }).mockResolvedValueOnce({ ok: false, status: 404 });
  expect((await fetchCurrentDashboardContext(42)).authorizationConfirmed).not.toBe(true);
});

test('submits the reviewed layout once and does not overwrite a conflict', async () => {
  fetchMock.mockResolvedValue({ ok: false, status: 409, json: async () => ({ message: 'Changed elsewhere' }) });
  await expect(saveDashboardWidgetPreferences(42, 'IT', [], 7)).rejects.toThrow('changed elsewhere');
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(JSON.parse(fetchMock.mock.calls[0][1].body).layout.version).toBe(7);
});

test('requires a valid saved layout before reporting success', async () => {
  fetchMock.mockResolvedValue({ ok: true, status: 200, json: async () => null });
  await expect(saveDashboardWidgetPreferences(42, 'IT', [], 7)).rejects.toThrow('could not be saved');
});

test("returns the server's normalized saved coordinates", async () => {
  fetchMock.mockResolvedValue({
    ok: true,
    status: 200,
    json: async () => ({ version: 8, widgets: [{ key: 'my-work', visible: true, x: 6, y: 2, w: 6, h: 3 }] }),
  });
  const saved = await saveDashboardWidgetPreferences(42, 'IT', [], 7);
  expect(saved.version).toBe(8);
  expect(saved.preferences).toEqual([expect.objectContaining({ widgetKey: 'my-work', x: 6, y: 2 })]);
});

test('coalesces only identical in-flight user/account/product/department/period scopes', async () => {
  let complete!: (value: any) => void;
  fetchMock.mockImplementation(
    () =>
      new Promise(resolve => {
        complete = resolve;
      }),
  );
  const first = fetchDashboardDataByProduct(812, { scopeKey: 'user1:account1', departmentId: 3, period: 'week' });
  const duplicate = fetchDashboardDataByProduct(812, { scopeKey: 'user1:account1', departmentId: 3, period: 'week' });
  expect(fetchMock).toHaveBeenCalledTimes(1);
  complete({ ok: true, json: async () => ({ totalTasks: 1 }) });
  await Promise.all([first, duplicate]);
  fetchMock.mockResolvedValue({ ok: true, json: async () => ({}) });
  await Promise.all([
    fetchDashboardDataByProduct(812, { scopeKey: 'user2:account1', departmentId: 3, period: 'week' }),
    fetchDashboardDataByProduct(812, { scopeKey: 'user1:account2', departmentId: 3, period: 'week' }),
    fetchDashboardDataByProduct(812, { scopeKey: 'user1:account1', departmentId: 4, period: 'week' }),
    fetchDashboardDataByProduct(812, { scopeKey: 'user1:account1', departmentId: 3, period: 'lastweek' }),
  ]);
  expect(fetchMock).toHaveBeenCalledTimes(5);
  expect(fetchMock.mock.calls[0][0]).toContain('departmentId=3');
  expect(fetchMock.mock.calls[0][0]).toContain('period=week');
});

test('department renaming/localization never changes its stable category', () => {
  expect(normalizeDashboardDepartment({ id: 7, name: 'Finance CTO Admin', categoryCode: 'IT' }).code).toBe('IT');
  expect(normalizeDashboardDepartment({ id: 7, name: 'Administration' }).code).toBe('GENERAL');
});

test('row scale is sent and rehydrated from the server, with legacy 64 fallback', async () => {
  fetchMock.mockResolvedValue({
    ok: true,
    status: 200,
    json: async () => ({ version: 9, rowHeight: 48, widgets: [] }),
  });
  const result = await saveDashboardWidgetPreferences(42, 'IT', [], 8, null, 48);
  expect(JSON.parse(fetchMock.mock.calls[0][1].body).layout.rowHeight).toBe(48);
  expect(result.rowHeight).toBe(48);
  fetchMock.mockResolvedValue({ ok: true, status: 200, json: async () => ({ version: 10, widgets: [] }) });
  expect((await saveDashboardWidgetPreferences(42, 'IT', [], 9)).rowHeight).toBe(64);
});
