import API_URLS from '@/config/apiConfig';
import { findAuthorizedProductRole, type ProductRoleCatalogItem } from '@/config/productRoles';
import { fetchProductRolesForAuthorization } from '@/hooks/useProductRoles';
import { authFetch } from '@/lib/api/apiClient';
import { readJson } from './workspaceApi';

export type WorkspaceExperienceMode = 'general' | 'delivery' | 'support' | 'operations';
export type WorkspaceAuthorizationStatus = 'initializing' | 'loading' | 'authorized' | 'unauthorized' | 'error';
export type DepartmentRole = 'manager' | 'member' | '';

/** What the server granted the signed-in person in the open product. */
export type WorkspaceAccess = {
  departmentName: string;
  departmentRole: DepartmentRole;
  productRoleName: string;
  productRoles: ProductRoleCatalogItem[];
  canAccessDeliveryControl: boolean;
};

export const NO_WORKSPACE_ACCESS: WorkspaceAccess = {
  departmentName: '',
  departmentRole: '',
  productRoleName: '',
  productRoles: [],
  canAccessDeliveryControl: false,
};

// The first list with a match wins, so "IT Support" is a support department.
const MODE_KEYWORDS: ReadonlyArray<[WorkspaceExperienceMode, readonly string[]]> = [
  ['support', ['support', 'help', 'service', 'system', 'müşteri', 'musteri']],
  ['delivery', ['developer', 'engineering', 'software', 'dev', 'yazılım', 'yazilim', 'it']],
  ['operations', ['sales', 'marketing', 'finance', 'operation', 'ops', 'hr', 'insan']],
];

export function deriveModeFromDepartment(departmentName: string): WorkspaceExperienceMode {
  const name = departmentName.trim().toLowerCase();
  return MODE_KEYWORDS.find(([, keywords]) => keywords.some(keyword => name.includes(keyword)))?.[0] ?? 'general';
}

/** One status for the whole workspace. Anything that is not proven for the current scope is never 'authorized'. */
export function resolveAuthorizationStatus({
  authStatus,
  hasUser,
  productsLoading,
  productsFailed,
  accessLoading,
  accessFailed,
  denied,
}: {
  authStatus: string;
  hasUser: boolean;
  productsLoading: boolean;
  productsFailed: boolean;
  accessLoading: boolean;
  accessFailed: boolean;
  denied: boolean;
}): WorkspaceAuthorizationStatus {
  if (authStatus === 'loading') return 'initializing';
  if (authStatus !== 'authenticated' || !hasUser) return 'unauthorized';
  if (productsLoading) return 'loading';
  if (productsFailed) return 'error';
  if (accessLoading) return 'loading';
  if (accessFailed) return denied ? 'unauthorized' : 'error';
  return 'authorized';
}

function readDepartment(data: unknown): Pick<WorkspaceAccess, 'departmentName' | 'departmentRole'> {
  if (!data || typeof data !== 'object') throw new Error('Invalid workspace department response');
  const { found, department, role } = data as { found?: unknown; department?: unknown; role?: unknown };
  const departmentName = found ? String(department || '') : '';
  if (!departmentName) return { departmentName: '', departmentRole: '' };
  const isManager = String(role || '').toLowerCase() === 'manager';
  return { departmentName, departmentRole: isManager ? 'manager' : 'member' };
}

/**
 * Loads department, product role and permissions of the person in a product. Any missing or unknown answer throws, so
 * access is never assumed. Resolves to null when `isCurrent` turns false while a request is under way.
 */
export async function loadWorkspaceAccess(
  productId: number,
  userId: number | undefined,
  isCurrent: () => boolean,
): Promise<WorkspaceAccess | null> {
  const [departmentResponse, productRoles] = await Promise.all([
    authFetch(API_URLS.supportTicketUserDepartment(productId)),
    fetchProductRolesForAuthorization(),
  ]);
  if (!isCurrent()) return null;
  const department = readDepartment(await readJson(departmentResponse, 'Workspace department access unavailable'));

  const roleResponse = await authFetch(API_URLS.productUserRole(productId));
  if (!isCurrent()) return null;
  const roleData = await readJson(roleResponse, 'Workspace role access unavailable');
  const role = roleData?.role ?? roleData?.Role ?? roleData?.roleName ?? roleData?.RoleName;
  if (typeof role !== 'string' || !role.trim()) throw new Error('Invalid workspace role response');
  const verifiedRole = findAuthorizedProductRole(role, productRoles);
  if (!verifiedRole) throw new Error('Unknown workspace role');

  let canAccessDeliveryControl = false;
  if (userId) {
    const permissionsResponse = await authFetch(
      `${API_URLS.productUserManagementUpdate}/${productId}/users/${userId}/permissions`,
    );
    if (!isCurrent()) return null;
    const permissions = await readJson(permissionsResponse, 'Workspace permissions unavailable');
    if (!permissions || typeof permissions !== 'object') throw new Error('Invalid workspace permission response');
    canAccessDeliveryControl = (permissions.canAccessDeliveryControl ?? permissions.CanAccessDeliveryControl) === true;
  }

  return isCurrent()
    ? { ...department, productRoleName: verifiedRole.name, productRoles, canAccessDeliveryControl }
    : null;
}
