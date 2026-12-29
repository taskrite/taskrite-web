import {
  WORKSPACE_BOOTSTRAP_TTL_MS,
  disableWorkspaceBootstrap,
  enableWorkspaceBootstrap,
  invalidateWorkspaceBootstrap,
  resetWorkspaceBootstrap,
  takeWorkspaceBootstrapResponse,
  workspaceBootstrapKey,
} from '../workspaceBootstrap';
import { WORKSPACE_AUTHORIZATION_CHANGED_EVENT } from '../../auth/workspaceAuthorizationEvents';

const BASE = 'https://api.example.test';
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const bootstrapBody = {
  version: 1,
  entries: {
    '/api/workspace-accounts': { status: 200, body: { accounts: [{ id: 3 }], canCreateCompany: true } },
    '/api/products?page=1&pageSize=100': { status: 200, body: { products: [{ id: 5 }], total: 1 } },
    '/api/products/roles': { status: 200, body: { roles: [] } },
    '/api/products/user/role/5': { status: 200, body: { role: 'Developer' } },
    '/api/ProductUserManagement/5/users/7/permissions': { status: 200, body: { canAccessDeliveryControl: true } },
    '/api/products/5/tickets/user-department': { status: 500, body: { message: 'never served' } },
    '/api/tasks?productId=5': { status: 200, body: ['not a startup read'] },
  },
};

let subject: string | null = '7';
let fetchMock: jest.Mock;

beforeEach(() => {
  disableWorkspaceBootstrap();
  subject = '7';
  localStorage.clear();
  fetchMock = jest.fn(() => Promise.resolve(json(bootstrapBody)));
  enableWorkspaceBootstrap({ baseUrl: BASE, fetch: fetchMock, subject: () => subject });
});
let now = 1_000_000;
afterEach(() => {
  disableWorkspaceBootstrap();
  jest.restoreAllMocks();
});

test('keys ignore path case, trailing slashes and query order', () => {
  expect(workspaceBootstrapKey(`${BASE}/api/Products/?pageSize=100&page=1`, BASE)).toBe(
    '/api/products?page=1&pagesize=100',
  );
  expect(workspaceBootstrapKey('/api/products?page=1&pageSize=100', BASE)).toBe('/api/products?page=1&pagesize=100');
  expect(workspaceBootstrapKey('https://elsewhere.test/api/products', BASE)).toBeNull();
});

test('startup reads share one bootstrap request and get the bodies of their own endpoints', async () => {
  const [accounts, products, permissions] = await Promise.all([
    takeWorkspaceBootstrapResponse(`${BASE}/api/workspace-accounts`),
    takeWorkspaceBootstrapResponse(`${BASE}/api/products?page=1&pageSize=100`),
    takeWorkspaceBootstrapResponse(`${BASE}/api/ProductUserManagement/5/users/7/permissions`),
  ]);
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(fetchMock).toHaveBeenCalledWith(`${BASE}/api/workspace/bootstrap`);
  expect(await accounts!.json()).toEqual({ accounts: [{ id: 3 }], canCreateCompany: true });
  expect(await products!.json()).toEqual({ products: [{ id: 5 }], total: 1 });
  expect(products!.status).toBe(200);
  expect(await permissions!.json()).toEqual({ canAccessDeliveryControl: true });
});

test('the last used product is sent as a hint', async () => {
  localStorage.setItem('taskrite.product.v2.7', '5');
  await takeWorkspaceBootstrapResponse(`${BASE}/api/products/roles`);
  expect(fetchMock).toHaveBeenCalledWith(`${BASE}/api/workspace/bootstrap?productId=5`);
  localStorage.setItem('taskrite.product.v2.7', 'choose');
  resetWorkspaceBootstrap();
  await takeWorkspaceBootstrapResponse(`${BASE}/api/products/roles`);
  expect(fetchMock).toHaveBeenLastCalledWith(`${BASE}/api/workspace/bootstrap`);
});

test('other reads, failed entries and missing entries go to the network', async () => {
  expect(await takeWorkspaceBootstrapResponse(`${BASE}/api/tasks?productId=5`)).toBeNull();
  expect(fetchMock).not.toHaveBeenCalled();
  expect(await takeWorkspaceBootstrapResponse(`${BASE}/api/products/5/tickets/user-department`)).toBeNull();
  expect(await takeWorkspaceBootstrapResponse(`${BASE}/api/products/user/role/6`)).toBeNull();
  expect(await takeWorkspaceBootstrapResponse(`${BASE}/api/products?page=1&pageSize=20`)).toBeNull();
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

test('a failed bootstrap is not retried and every read falls back', async () => {
  fetchMock.mockResolvedValueOnce(json({ code: 'FORBIDDEN' }, 403));
  expect(await takeWorkspaceBootstrapResponse(`${BASE}/api/workspace-accounts`)).toBeNull();
  expect(await takeWorkspaceBootstrapResponse(`${BASE}/api/products/roles`)).toBeNull();
  fetchMock.mockRejectedValueOnce(new TypeError('offline'));
  resetWorkspaceBootstrap();
  expect(await takeWorkspaceBootstrapResponse(`${BASE}/api/products/roles`)).toBeNull();
  expect(fetchMock).toHaveBeenCalledTimes(2);
});

test('entries expire, and writes or authorization changes drop them', async () => {
  now = 1_000_000;
  jest.spyOn(Date, 'now').mockImplementation(() => now);
  expect(await takeWorkspaceBootstrapResponse(`${BASE}/api/products/roles`)).not.toBeNull();
  now = 1_000_000 + WORKSPACE_BOOTSTRAP_TTL_MS + 1;
  expect(await takeWorkspaceBootstrapResponse(`${BASE}/api/products/roles`)).toBeNull();

  resetWorkspaceBootstrap();
  now = 2_000_000;
  expect(await takeWorkspaceBootstrapResponse(`${BASE}/api/products/roles`)).not.toBeNull();
  invalidateWorkspaceBootstrap();
  expect(await takeWorkspaceBootstrapResponse(`${BASE}/api/products/roles`)).toBeNull();

  resetWorkspaceBootstrap();
  expect(await takeWorkspaceBootstrapResponse(`${BASE}/api/products/roles`)).not.toBeNull();
  window.dispatchEvent(new CustomEvent(WORKSPACE_AUTHORIZATION_CHANGED_EVENT));
  expect(await takeWorkspaceBootstrapResponse(`${BASE}/api/products/roles`)).toBeNull();
  // Invalidation does not start another bootstrap for the same user.
  expect(fetchMock).toHaveBeenCalledTimes(3);
});

test('a response for a previous user is never served to the next one', async () => {
  let resolve!: (response: Response) => void;
  fetchMock.mockReturnValueOnce(
    new Promise<Response>(done => {
      resolve = done;
    }),
  );
  const first = takeWorkspaceBootstrapResponse(`${BASE}/api/workspace-accounts`);
  subject = '8';
  resetWorkspaceBootstrap();
  resolve(json(bootstrapBody));
  expect(await first).toBeNull();
  const second = await takeWorkspaceBootstrapResponse(`${BASE}/api/workspace-accounts`);
  expect(fetchMock).toHaveBeenCalledTimes(2);
  expect(second).not.toBeNull();
});

test('nothing is served before sign-in or while disabled', async () => {
  subject = null;
  expect(await takeWorkspaceBootstrapResponse(`${BASE}/api/products/roles`)).toBeNull();
  disableWorkspaceBootstrap();
  subject = '7';
  expect(await takeWorkspaceBootstrapResponse(`${BASE}/api/products/roles`)).toBeNull();
  expect(fetchMock).not.toHaveBeenCalled();
});
