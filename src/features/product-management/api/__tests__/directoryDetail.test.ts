import {
  detailFailure,
  DirectoryAccessError,
  loadDirectoryProduct,
  loadDirectoryProducts,
  normalizeDirectoryProduct,
} from '../directoryDetail';
import { parseProductsResponse } from '../productManagementAdapters';
import { fetchProductsResponse } from '../productManagementApi';
import { parseEntityId } from '@/hooks/useDirectoryNavigation';

jest.mock('react-router-dom', () => {
  const { TextEncoder, TextDecoder } = jest.requireActual('util');
  Object.assign(global, { TextEncoder, TextDecoder });
  return jest.requireActual('react-router');
});
jest.mock('../productManagementApi', () => ({ fetchProductsResponse: jest.fn() }));
const fetchPage = fetchProductsResponse as jest.Mock;
const response = (products: unknown[], total: number) => ({ ok: true, json: async () => ({ products, total }) });

test('manager profile name and surname take priority over username and avatar survives normalization', () => {
  const raw = {
    id: 9,
    name: 'Operations',
    managerUserId: 7,
    manager_UserName: 'ada.login',
    managerName: ' Ada ',
    managerSurname: ' Lovelace ',
    managerAvatarUrl: '/api/UserProfiles/avatar/7',
  };
  const parsed = parseProductsResponse({ products: [raw] }, 1, 100);
  expect(normalizeDirectoryProduct(parsed.products[0])).toMatchObject({
    manager: 'Ada Lovelace',
    managerUserId: 7,
    managerAvatarUrl: '/api/UserProfiles/avatar/7',
  });
});
test.each([
  { managerName: null, managerSurname: null, expected: 'ada.login' },
  { managerName: 'Ada', managerSurname: '', expected: 'Ada' },
])('manager profile fallback remains usable without a full profile: %s', value => {
  const parsed = parseProductsResponse(
    { products: [{ id: 9, name: 'Operations', managerUserName: 'ada.login', ...value }] },
    1,
    100,
  );
  expect(normalizeDirectoryProduct(parsed.products[0]).manager).toBe(value.expected);
  expect(normalizeDirectoryProduct(parsed.products[0]).managerAvatarUrl).toBeNull();
});
beforeEach(() => fetchPage.mockReset());

test('resolves a deep link beyond the first authorized page without directory search or filters', async () => {
  fetchPage
    .mockResolvedValueOnce(response([{ id: 1, name: 'First' }], 2))
    .mockResolvedValueOnce(response([{ id: 9, name: 'Target', managerUserId: 7 }], 2));
  expect(await loadDirectoryProduct(9, () => false)).toMatchObject({ id: 9, name: 'Target', managerUserId: 7 });
  expect(fetchPage.mock.calls).toEqual([[{ page: 1, pageSize: 100 }], [{ page: 2, pageSize: 100 }]]);
});

test('never substitutes a different entity and stops when a server ignores pagination', async () => {
  fetchPage.mockResolvedValue(response([{ id: 1, name: 'Other' }], 1000));
  expect(await loadDirectoryProduct(999, () => false)).toBeNull();
  expect(fetchPage).toHaveBeenCalledTimes(2);
});

test('does not continue a cancelled request or return a record from the previous scope', async () => {
  let cancelled = false;
  fetchPage.mockImplementation(async () => {
    cancelled = true;
    return response([{ id: 9, name: 'Old scope' }], 1);
  });
  expect(await loadDirectoryProduct(9, () => cancelled)).toBeNull();
  expect(fetchPage).toHaveBeenCalledTimes(1);
});

test('distinguishes denied, removed and failed requests', async () => {
  fetchPage.mockResolvedValue({ ok: false, status: 403 });
  await expect(loadDirectoryProduct(9, () => false)).rejects.toMatchObject({ status: 403 });
  expect(detailFailure(new DirectoryAccessError(403))).toBe('forbidden');
  expect(detailFailure(new DirectoryAccessError(404))).toBe('not-found');
  expect(detailFailure(new Error('Network'))).toBe('error');
});

test.each(['0', '-1', '1.5', '1e2', 'Infinity', 'abc', '9007199254740992', '01'])(
  'rejects invalid entity ID %s before a request',
  value => {
    expect(parseEntityId(value)).toBeNull();
  },
);

test('loads the complete authorized collection with server paging but no UI filters or quota truncation', async () => {
  fetchPage
    .mockResolvedValueOnce(response([{ id: 1, name: 'One' }], 2))
    .mockResolvedValueOnce(response([{ id: 9, name: 'Two' }], 2));
  expect((await loadDirectoryProducts(() => false)).map(product => product.id)).toEqual([1, 9]);
  expect(fetchPage.mock.calls).toEqual([[{ page: 1, pageSize: 100 }], [{ page: 2, pageSize: 100 }]]);
});

test('does not expose a partial collection after denial or a server ignoring pagination', async () => {
  fetchPage
    .mockResolvedValueOnce(response([{ id: 1, name: 'One' }], 2))
    .mockResolvedValueOnce({ ok: false, status: 403 });
  await expect(loadDirectoryProducts(() => false)).rejects.toMatchObject({ status: 403 });
  fetchPage.mockReset().mockResolvedValue(response([{ id: 1, name: 'Repeated' }], 1000));
  await expect(loadDirectoryProducts(() => false)).rejects.toThrow('Incomplete product directory');
  expect(fetchPage).toHaveBeenCalledTimes(2);
});

test('discards directory records returned after scope cancellation', async () => {
  let cancelled = false;
  fetchPage.mockImplementation(async () => {
    cancelled = true;
    return response([{ id: 1, name: 'Old tenant' }], 1);
  });
  expect(await loadDirectoryProducts(() => cancelled)).toEqual([]);
});

test('keeps the selected workspace on every directory page request', async () => {
  fetchPage
    .mockResolvedValueOnce(response([{ id: 1, name: 'One', accountId: 22 }], 2))
    .mockResolvedValueOnce(response([{ id: 9, name: 'Two', accountId: 22 }], 2));
  expect((await loadDirectoryProducts(() => false, 22)).map(product => product.id)).toEqual([1, 9]);
  expect(fetchPage.mock.calls).toEqual([
    [{ page: 1, pageSize: 100, accountId: 22 }],
    [{ page: 2, pageSize: 100, accountId: 22 }],
  ]);
});

test('deep links are resolved within the selected workspace', async () => {
  fetchPage.mockResolvedValue(response([{ id: 1, name: 'Scoped product', accountId: 11 }], 1));
  expect(await loadDirectoryProduct(9, () => false, 11)).toBeNull();
  expect(fetchPage).toHaveBeenCalledWith({ page: 1, pageSize: 100, accountId: 11 });
});
