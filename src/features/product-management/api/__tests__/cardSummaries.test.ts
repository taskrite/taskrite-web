import { authFetch } from '@/lib/api/apiClient';
import { resetSessionScope } from '@/lib/auth/sessionScope';
import { loadProductCardSignals } from '../cardSummaries';
jest.mock('@/lib/api/apiClient', () => ({ authFetch: jest.fn() }));
const fetchMock = authFetch as jest.Mock;
const ok = (data: any) => ({ ok: true, status: 200, json: async () => data });
const item = (id: number) => ({
  productId: id,
  pendingInvitations: 3,
  invitationsLoaded: true,
  gitlabConnections: 1,
  activeGitlabConnections: 1,
  gitlabLoaded: true,
  gitlabProjectNames: ['Same-name repo'],
});
beforeEach(() => fetchMock.mockReset());

test.each([0, 1, 8, 50, 201])(
  '%i products use bounded summary HTTP requests, never per-product config/invitation requests',
  async count => {
    fetchMock.mockImplementation(async (url: string, init: any) => {
      expect(url).toMatch(/products\/card-summaries$/);
      const body = JSON.parse(init.body);
      expect(body.accountId).toBe(10);
      expect(body.productIds.length).toBeLessThanOrEqual(100);
      return ok({ accountId: 10, items: body.productIds.map(item) });
    });
    const signals = await loadProductCardSignals(
      10,
      Array.from({ length: count }, (_, i) => i + 1),
    );
    expect(Object.keys(signals)).toHaveLength(count);
    expect(fetchMock).toHaveBeenCalledTimes(Math.ceil(count / 100));
  },
);

test('partial authorization results do not invent loaded-zero data for omitted products', async () => {
  fetchMock.mockResolvedValue(ok({ accountId: 10, items: [item(1)] }));
  const result = await loadProductCardSignals(10, [1, 2]);
  expect(result[1].pendingInvitations).toBe(3);
  expect(result[2]).toBeUndefined();
});

test.each([
  { accountId: 20, items: [item(1)] },
  { accountId: 10, items: [item(2)] },
])('foreign scope result fails closed', async response => {
  fetchMock.mockResolvedValue(ok(response));
  await expect(loadProductCardSignals(10, [1])).rejects.toThrow('mismatch');
});

test('delayed response after cancellation or session reset is discarded', async () => {
  let resolve!: (value: any) => void;
  let cancelled = false;
  fetchMock.mockImplementation(
    () =>
      new Promise(r => {
        resolve = r;
      }),
  );
  const old = loadProductCardSignals(10, [1], () => cancelled);
  cancelled = true;
  resolve(ok({ accountId: 10, items: [item(1)] }));
  expect(await old).toEqual({});
  const stale = loadProductCardSignals(10, [1]);
  resetSessionScope();
  resolve(ok({ accountId: 10, items: [item(1)] }));
  expect(await stale).toEqual({});
});

test('batch failure is surfaced and no per-product fallback can leak cached metadata', async () => {
  fetchMock.mockResolvedValue({ ok: false, status: 403 });
  await expect(loadProductCardSignals(10, [1, 2])).rejects.toMatchObject({ status: 403 });
  expect(fetchMock).toHaveBeenCalledTimes(1);
});
