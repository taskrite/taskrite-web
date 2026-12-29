import { useProduct } from '../context/ProductContext';

/**
 * The workspace and product a page belongs to, for its breadcrumb. When the product carries the workspace's
 * name it is shown once, so the trail never reads "Acme / Acme".
 */
export function scopeTrail(accountName?: string | null, productName?: string | null): string[] {
  const account = accountName?.trim() || '';
  const product = productName?.trim() || '';
  return [account, product && product !== account ? product : ''].filter(Boolean);
}

/** Breadcrumb start for the current page: workspace (and product when the page is product scoped). */
export function useScopeTrail(fallback: string, includeProduct = true): string[] {
  const { currentAccountName, currentProduct } = useProduct();
  const trail = scopeTrail(currentAccountName, includeProduct ? currentProduct : null);
  return trail.length ? trail : [fallback];
}
