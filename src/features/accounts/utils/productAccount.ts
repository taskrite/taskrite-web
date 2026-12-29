export type ProductWorkspace = {
  isAccountOwner?: boolean;
  id: number;
  name: string;
  accountId: number | null;
  accountName: string;
  accountSlug: string;
  accountStatus: string;
  deploymentType: string;
  productImageUrl?: string | null;
  description?: string;
  /** The product's manager; the API lets only this person change its departments. */
  managerUserId?: number;
};

export type ProductWorkspaceApiItem = {
  isAccountOwner?: boolean;
  IsAccountOwner?: boolean;
  id?: number;
  ID?: number;
  productId?: number;
  ProductId?: number;
  name?: string;
  productName?: string;
  PRODUCT_NAME?: string;
  Name?: string;
  managerUserId?: number | null;
  ManagerUserId?: number | null;
  description?: string | null;
  Description?: string | null;
  accountId?: number | string | null;
  AccountId?: number | string | null;
  tenantId?: number | string | null;
  TenantId?: number | string | null;
  accountName?: string | null;
  AccountName?: string | null;
  tenantName?: string | null;
  TenantName?: string | null;
  accountSlug?: string | null;
  AccountSlug?: string | null;
  tenantSlug?: string | null;
  TenantSlug?: string | null;
  accountStatus?: string | null;
  AccountStatus?: string | null;
  tenantStatus?: string | null;
  TenantStatus?: string | null;
  deploymentType?: string | null;
  DeploymentType?: string | null;
  productImageUrl?: string | null;
  ProductImageUrl?: string | null;
  imageUrl?: string | null;
  ImageUrl?: string | null;
  logoUrl?: string | null;
  LogoUrl?: string | null;
  status?: string | number | boolean | null;
  Status?: string | number | boolean | null;
  isActive?: boolean | number | string | null;
  IsActive?: boolean | number | string | null;
  active?: boolean | number | string | null;
  Active?: boolean | number | string | null;
};

function readString(...values: Array<unknown>) {
  for (const value of values) {
    if (typeof value === 'string' && value.trim().length > 0) return value.trim();
  }
  return '';
}

function readNumber(...values: Array<unknown>) {
  for (const value of values) {
    const numeric = Number(value);
    if (Number.isFinite(numeric) && numeric > 0) return numeric;
  }
  return null;
}

export function isActiveProductWorkspace(product: ProductWorkspaceApiItem) {
  const rawStatus = product.status ?? product.Status;
  if (rawStatus !== undefined && rawStatus !== null) {
    if (typeof rawStatus === 'boolean') return rawStatus;
    if (typeof rawStatus === 'number') return rawStatus === 1;
    const normalizedStatus = rawStatus.trim().toLowerCase();
    return normalizedStatus === 'active' || normalizedStatus === '1' || normalizedStatus === 'true';
  }

  const rawActive = product.isActive ?? product.IsActive ?? product.active ?? product.Active;
  if (rawActive === undefined || rawActive === null) return true;
  if (typeof rawActive === 'boolean') return rawActive;
  if (typeof rawActive === 'number') return rawActive === 1;
  const normalizedActive = rawActive.trim().toLowerCase();
  return normalizedActive === 'active' || normalizedActive === '1' || normalizedActive === 'true';
}

export function normalizeProductWorkspace(product: ProductWorkspaceApiItem): ProductWorkspace {
  const description = readString(product.description, product.Description);
  const managerUserId = readNumber(product.managerUserId, product.ManagerUserId);
  return {
    ...(description ? { description } : {}),
    ...(managerUserId ? { managerUserId } : {}),
    id: readNumber(product.id, product.ID, product.productId, product.ProductId) ?? 0,
    name: readString(product.name, product.productName, product.PRODUCT_NAME, product.Name),
    accountId: readNumber(product.accountId, product.AccountId, product.tenantId, product.TenantId),
    ...((product.isAccountOwner ?? product.IsAccountOwner) === true ? { isAccountOwner: true } : {}),
    accountName: readString(product.accountName, product.AccountName, product.tenantName, product.TenantName),
    accountSlug: readString(product.accountSlug, product.AccountSlug, product.tenantSlug, product.TenantSlug),
    accountStatus: readString(product.accountStatus, product.AccountStatus, product.tenantStatus, product.TenantStatus),
    deploymentType: readString(product.deploymentType, product.DeploymentType),
    productImageUrl:
      readString(
        product.productImageUrl,
        product.ProductImageUrl,
        product.imageUrl,
        product.ImageUrl,
        product.logoUrl,
        product.LogoUrl,
      ) || null,
  };
}
