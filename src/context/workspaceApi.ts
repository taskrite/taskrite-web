import API_URLS, { API_BASE_URL } from '@/config/apiConfig';
import {
  isActiveProductWorkspace,
  normalizeProductWorkspace,
  type ProductWorkspace,
  type ProductWorkspaceApiItem,
} from '@/features/accounts/utils/productAccount';
import { authFetch } from '@/lib/api/apiClient';
import { errorStatus } from '@/lib/api/errorShape';

export type WorkspaceLoadError = 'network' | 'server' | 'unauthorized' | 'forbidden';
export type WorkspaceAccount = { id: number; name: string; role: string; isOwner?: boolean };
export type WorkspaceAccounts = { accounts: WorkspaceAccount[]; canCreateCompany: boolean };

export const workspaceAccountsUrl = `${API_BASE_URL}/api/workspace-accounts`;

const PRODUCT_PAGE_SIZE = 100;

export function classifyLoadError(error: unknown): WorkspaceLoadError {
  const status = errorStatus(error);
  if (status === 401) return 'unauthorized';
  if (status === 403) return 'forbidden';
  return status ? 'server' : 'network';
}

/** The response body; a failed response becomes an error that carries the HTTP status. */
export async function readJson(response: Response, failureMessage: string) {
  if (!response.ok) throw Object.assign(new Error(failureMessage), { status: response.status });
  return response.json();
}

async function getJson(url: string, failureMessage: string) {
  return readJson(await authFetch(url), failureMessage);
}

export async function fetchWorkspaceAccounts(): Promise<WorkspaceAccounts> {
  const data = await getJson(workspaceAccountsUrl, 'Accounts unavailable');
  if (!Array.isArray(data.accounts)) throw new Error('Invalid accounts');
  return { accounts: data.accounts, canCreateCompany: data.canCreateCompany === true };
}

/** Loads every page of the product list. Resolves to null when `isCurrent` turns false between two pages. */
export async function fetchProductCollection(isCurrent: () => boolean): Promise<ProductWorkspaceApiItem[] | null> {
  const getPage = (page: number) =>
    getJson(`${API_URLS.products}?page=${page}&pageSize=${PRODUCT_PAGE_SIZE}`, 'Products unavailable');

  const first = await getPage(1);
  const products: ProductWorkspaceApiItem[] = Array.isArray(first?.products) ? first.products : first;
  if (!Array.isArray(products)) throw new Error('Invalid product response');

  const total = Number(first.total);
  const lastPage = Math.ceil(total / PRODUCT_PAGE_SIZE);
  for (let page = 2; products.length < total && page <= lastPage; page++) {
    if (!isCurrent()) return null;
    const next = await getPage(page);
    if (!Array.isArray(next.products) || next.products.length === 0) throw new Error('Incomplete products');
    products.push(...next.products);
  }
  return products;
}

/** The products a person can work in: active, identified and named. */
export function toSelectableProducts(collection: ProductWorkspaceApiItem[]): ProductWorkspace[] {
  return collection
    .filter(isActiveProductWorkspace)
    .map(normalizeProductWorkspace)
    .filter(product => product.id > 0 && product.name.trim());
}
