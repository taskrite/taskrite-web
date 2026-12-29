import type { GitLabFormState, GitLabIntegrationConfig } from '../types';
import { normalizeGitLabConfigs as normalizeSharedGitLabConfigs } from '@/features/task-management/utils/git/gitLabConfig';
import { field, text } from '@/lib/api/payload';

export function getGitLabConfigKey(config: Pick<GitLabIntegrationConfig, 'id' | 'baseUrl' | 'projectId'>) {
  return String(config.id ?? `${config.baseUrl}::${config.projectId}`);
}

export function createEmptyGitLabForm(): GitLabFormState {
  return {
    id: null,
    baseUrl: '',
    projectName: '',
    projectId: '',
    personalAccessToken: '',
    defaultBranch: '',
    isActive: true,
  };
}

export function mapGitLabConfigToForm(config: GitLabIntegrationConfig | null): GitLabFormState {
  return {
    id: config?.id ?? null,
    baseUrl: config?.baseUrl ?? '',
    projectName: config?.projectName ?? '',
    projectId: config?.projectId ?? '',
    personalAccessToken: '',
    defaultBranch: config?.defaultBranch ?? '',
    isActive: config?.isActive ?? true,
  };
}

export function normalizeGitLabConfigs(data: unknown, fallbackProductId = 0): GitLabIntegrationConfig[] {
  return normalizeSharedGitLabConfigs(data, fallbackProductId);
}

export function parseProductsResponse(data: unknown, fallbackPage: number, fallbackPageSize: number) {
  const products = field(data, 'products');
  const arr: unknown[] = Array.isArray(products) ? products : Array.isArray(data) ? data : [];
  const items = arr
    .map(d => {
      const id = field(d, 'id', 'ID', 'Id') ?? 0;
      const name = field(d, 'name', 'Name', 'PRODUCT_NAME', 'product') ?? '';
      const managerUserId = field(d, 'managerUserId', 'Manager_User_ID', 'managerUserid', 'manager_user_id');
      const managerUserName = text(d, ['manager_UserName', 'managerUserName', 'ManagerUserName']);
      const managerName = [field(d, 'managerName', 'ManagerName'), field(d, 'managerSurname', 'ManagerSurname')]
        .map(value => String(value ?? '').trim())
        .filter(Boolean)
        .join(' ');
      const managerAvatarUrl = (field(d, 'managerAvatarUrl', 'ManagerAvatarUrl') ?? null) as string | null;
      const teamCount = (field(d, 'teamCount', 'TeamCount') ?? 0) as number;
      const productImageUrl = (field(
        d,
        'productImageUrl',
        'ProductImageUrl',
        'imageUrl',
        'ImageUrl',
        'logoUrl',
        'LogoUrl',
      ) ?? null) as string | null;

      return {
        id: Number(id) || 0,
        name: String(name),
        accountId: Number(field(d, 'accountId', 'AccountId')) || null,
        accountName: text(d, ['accountName', 'AccountName']),
        manager: managerName || managerUserName || '',
        managerAvatarUrl,
        createdAt: (field(d, 'createdAt') ?? '') as string,
        description: (field(d, 'description') ?? '') as string,
        // Older endpoints send an active flag (true/false or 1/0) instead of a status string.
        status: field(d, 'status') as string | number | boolean | undefined,
        teamCount,
        managerUserName,
        managerUserId: Number(managerUserId) || 0,
        productImageUrl,
      };
    })
    .filter(product => product.id && product.name);

  return {
    products: items,
    total: Number(field(data, 'total', 'Total') ?? items.length) || 0,
    page: Number(field(data, 'page', 'Page') ?? fallbackPage) || fallbackPage,
    pageSize: Number(field(data, 'pageSize', 'PageSize') ?? fallbackPageSize) || fallbackPageSize,
  };
}
