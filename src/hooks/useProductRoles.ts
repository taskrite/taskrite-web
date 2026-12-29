import React from 'react';

import API_URLS from '../config/apiConfig';
import { FALLBACK_PRODUCT_ROLES, type ProductRoleCatalogItem, type ProductRoleOption } from '../config/productRoles';
import { authFetch } from '../lib/api/apiClient';

function toBoolean(value: unknown, fallback = false) {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value !== 0;
  if (typeof value === 'string') return ['true', '1', 'yes'].includes(value.trim().toLowerCase());
  return fallback;
}

function normalizeRoleItem(item: Record<string, unknown> | null, index: number): ProductRoleCatalogItem | null {
  const name = String(
    item?.name ?? item?.Name ?? item?.label ?? item?.Label ?? item?.value ?? item?.Value ?? '',
  ).trim();
  if (!name) return null;

  const key = String(item?.key ?? item?.Key ?? name).trim();

  return {
    id: Number(item?.id ?? item?.Id) || undefined,
    key,
    name,
    value: name,
    label: name,
    description: String(item?.description ?? item?.Description ?? ''),
    canManageMembers: toBoolean(item?.canManageMembers ?? item?.CanManageMembers),
    canAccessDeliveryControl: toBoolean(item?.canAccessDeliveryControl ?? item?.CanAccessDeliveryControl),
    canAccessBilling: toBoolean(item?.canAccessBilling ?? item?.CanAccessBilling),
    sortOrder: Number(item?.sortOrder ?? item?.SortOrder ?? index),
    isActive: toBoolean(item?.isActive ?? item?.IsActive, true),
  };
}

function parseRolesResponse(data: unknown): ProductRoleCatalogItem[] {
  const body = data as { roles?: unknown; Roles?: unknown } | null;
  const rawItems: Array<Record<string, unknown> | null> = Array.isArray(body?.roles)
    ? body.roles
    : Array.isArray(body?.Roles)
      ? body.Roles
      : Array.isArray(data)
        ? data
        : [];
  return rawItems
    .map(normalizeRoleItem)
    .filter((item: ProductRoleCatalogItem | null): item is ProductRoleCatalogItem => Boolean(item))
    .filter((item: ProductRoleCatalogItem) => item.isActive !== false)
    .sort((a: ProductRoleCatalogItem, b: ProductRoleCatalogItem) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
}

const PRODUCT_ROLES_CACHE_TTL_MS = 5 * 60 * 1000;

/** Authorization consumers must not use editor fallback options or the metadata TTL. */
export async function fetchProductRolesForAuthorization(): Promise<ProductRoleCatalogItem[]> {
  const response = await authFetch(API_URLS.productRoles);
  if (!response.ok) throw new Error('Product role authorization unavailable');
  const roles = parseRolesResponse(await response.json());
  if (!roles.length) throw new Error('Invalid product role authorization catalog');
  return roles;
}

let cachedRoles: { roles: ProductRoleCatalogItem[]; fetchedAt: number } | null = null;
let inFlightRolesPromise: Promise<ProductRoleCatalogItem[]> | null = null;

function hasFreshRolesCache() {
  return Boolean(cachedRoles && Date.now() - cachedRoles.fetchedAt < PRODUCT_ROLES_CACHE_TTL_MS);
}

async function loadProductRoles(): Promise<ProductRoleCatalogItem[]> {
  if (hasFreshRolesCache() && cachedRoles) {
    return cachedRoles.roles;
  }

  if (inFlightRolesPromise) {
    return inFlightRolesPromise;
  }

  inFlightRolesPromise = (async () => {
    const response = await authFetch(API_URLS.productRoles);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);

    const data = await response.json().catch(() => ({}));
    const roles = parseRolesResponse(data);
    const nextRoles = roles.length > 0 ? roles : FALLBACK_PRODUCT_ROLES;
    cachedRoles = { roles: nextRoles, fetchedAt: Date.now() };
    return nextRoles;
  })();

  try {
    return await inFlightRolesPromise;
  } finally {
    inFlightRolesPromise = null;
  }
}

export function useProductRoles() {
  const [roles, setRoles] = React.useState<ProductRoleCatalogItem[]>(
    hasFreshRolesCache() && cachedRoles ? cachedRoles.roles : FALLBACK_PRODUCT_ROLES,
  );
  const [isLoading, setIsLoading] = React.useState(false);
  const [error, setError] = React.useState<Error | null>(null);

  React.useEffect(() => {
    let cancelled = false;

    async function loadRoles() {
      try {
        setIsLoading(true);
        setError(null);
        const nextRoles = await loadProductRoles();
        if (!cancelled) setRoles(nextRoles);
      } catch (err) {
        if (!cancelled) {
          setRoles(FALLBACK_PRODUCT_ROLES);
          setError(err instanceof Error ? err : new Error('Product roles could not be loaded.'));
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    void loadRoles();

    return () => {
      cancelled = true;
    };
  }, []);

  const options = React.useMemo<ProductRoleOption[]>(
    () => roles.map(role => ({ value: role.value, label: role.label })),
    [roles],
  );

  return { roles, options, isLoading, error };
}
