import { fetchProductsResponse } from './productManagementApi';
import { parseProductsResponse } from './productManagementAdapters';
import type { Product } from '../types';

export type DetailStatus = 'loading' | 'ready' | 'not-found' | 'forbidden' | 'error';
export class DirectoryAccessError extends Error {
  constructor(public status: number) {
    super(`HTTP ${status}`);
  }
}

export function normalizeDirectoryProduct(
  product: ReturnType<typeof parseProductsResponse>['products'][number],
): Product {
  return {
    id: product.id,
    name: product.name,
    accountId: product.accountId,
    accountName: product.accountName,
    manager: product.manager || `User ${product.managerUserId || 'Unknown'}`,
    managerAvatarUrl: product.managerAvatarUrl,
    managerUserId: product.managerUserId,
    status: product.status === false || product.status === 0 || product.status === 'inactive' ? 'inactive' : 'active',
    teamSize: typeof product.teamCount === 'number' ? product.teamCount : 0,
    createdAt: product.createdAt || '',
    description: product.description || '',
    productImageUrl: product.productImageUrl || null,
  };
}

/** Resolve deep links against the authenticated workspace collection, including later pages.
 * Never trust route-state records or a different workspace's cached products. */
export async function loadDirectoryProduct(
  id: number,
  isCancelled: () => boolean,
  accountId?: number,
): Promise<Product | null> {
  const seen = new Set<number>();
  for (let page = 1; !isCancelled(); page += 1) {
    const response = await fetchProductsResponse({
      page,
      pageSize: 100,
      ...(accountId !== undefined ? { accountId } : {}),
    });
    if (!response.ok) throw new DirectoryAccessError(response.status);
    const data = await response.json();
    if (isCancelled()) return null;
    const parsed = parseProductsResponse(data, page, 100);
    const records: Product[] = parsed.products.map(normalizeDirectoryProduct);
    const found = records.find(product => product.id === id);
    if (found) return found;
    const previousSize = seen.size;
    records.forEach(product => seen.add(product.id));
    if (!parsed.products.length || seen.size === previousSize || seen.size >= parsed.total) return null;
  }
  return null;
}

export function detailFailure(error: unknown): DetailStatus {
  if (error instanceof DirectoryAccessError) {
    if (error.status === 401 || error.status === 403) return 'forbidden';
    if (error.status === 404 || error.status === 410) return 'not-found';
  }
  return 'error';
}

/** Keep every page in the requested workspace; creation quotas never truncate memberships. */
export async function loadDirectoryProducts(isCancelled: () => boolean, accountId?: number): Promise<Product[]> {
  const records = new Map<number, Product>();
  for (let page = 1; !isCancelled(); page += 1) {
    const response = await fetchProductsResponse({
      page,
      pageSize: 100,
      ...(accountId !== undefined ? { accountId } : {}),
    });
    if (!response.ok) throw new DirectoryAccessError(response.status);
    const data: unknown = await response.json();
    if (isCancelled()) return [];
    const parsed = parseProductsResponse(data, page, 100);
    const previousSize = records.size;
    const normalized: Product[] = parsed.products.map(normalizeDirectoryProduct);
    normalized.forEach(product => records.set(product.id, product));
    if (records.size >= parsed.total) return [...records.values()];
    if (!parsed.products.length || records.size === previousSize) throw new Error('Incomplete product directory');
  }
  return [];
}
