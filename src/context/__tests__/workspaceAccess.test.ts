import { FALLBACK_PRODUCT_ROLES } from '@/config/productRoles';
import { authFetch } from '@/lib/api/apiClient';
import { deriveModeFromDepartment, loadWorkspaceAccess, resolveAuthorizationStatus } from '../workspaceAccess';

jest.mock('@/lib/api/apiClient', () => ({ authFetch: jest.fn() }));
jest.mock('@/hooks/useProductRoles', () => ({
  fetchProductRolesForAuthorization: async () =>
    jest.requireActual<typeof import('@/config/productRoles')>('@/config/productRoles').FALLBACK_PRODUCT_ROLES,
}));

const answer = (body: unknown, status = 200) =>
  ({ ok: status < 400, status, json: async () => body }) as unknown as Response;
const mockFetch = authFetch as jest.MockedFunction<typeof authFetch>;
const answerWith = (...responses: Response[]) =>
  responses.forEach(response => mockFetch.mockResolvedValueOnce(response));

beforeEach(() => mockFetch.mockReset());

describe('deriveModeFromDepartment', () => {
  it.each([
    ['', 'general'],
    ['Board', 'general'],
    ['IT Support', 'support'],
    [' Yazılım ', 'delivery'],
    ['Marketing', 'operations'],
  ])('maps "%s" to %s', (department, mode) => {
    expect(deriveModeFromDepartment(department)).toBe(mode);
  });
});

describe('resolveAuthorizationStatus', () => {
  const verified = {
    authStatus: 'authenticated',
    hasUser: true,
    productsLoading: false,
    productsFailed: false,
    accessLoading: false,
    accessFailed: false,
    denied: false,
  };

  it.each([
    [{}, 'authorized'],
    [{ authStatus: 'loading', hasUser: false }, 'initializing'],
    [{ authStatus: 'unauthenticated' }, 'unauthorized'],
    [{ hasUser: false }, 'unauthorized'],
    [{ productsLoading: true, productsFailed: true }, 'loading'],
    [{ productsFailed: true, accessLoading: true }, 'error'],
    [{ accessLoading: true, accessFailed: true }, 'loading'],
    [{ accessFailed: true }, 'error'],
    [{ accessFailed: true, denied: true }, 'unauthorized'],
  ])('%o is %s', (change, status) => {
    expect(resolveAuthorizationStatus({ ...verified, ...change })).toBe(status);
  });
});

describe('loadWorkspaceAccess', () => {
  const load = (isCurrent = () => true) => loadWorkspaceAccess(3, 7, isCurrent);

  it('combines department, role and permissions', async () => {
    answerWith(
      answer({ found: true, department: 'QA', role: 'Manager' }),
      answer({ role: 'cto' }),
      answer({ CanAccessDeliveryControl: true }),
    );

    await expect(load()).resolves.toEqual({
      departmentName: 'QA',
      departmentRole: 'manager',
      productRoleName: 'CTO',
      productRoles: FALLBACK_PRODUCT_ROLES,
      canAccessDeliveryControl: true,
    });
  });

  it('never assumes access from an unknown role or a failed answer', async () => {
    answerWith(answer({ found: false }), answer({ role: 'wizard' }));
    await expect(load()).rejects.toThrow('Unknown workspace role');

    answerWith(answer({ found: false }), answer({}, 403));
    await expect(load()).rejects.toMatchObject({ status: 403 });
  });

  it('stops asking once the workspace changed', async () => {
    answerWith(answer({ found: false }));

    await expect(load(() => false)).resolves.toBeNull();
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });
});
