import API_URLS from '@/config/apiConfig';
import { authFetch } from '@/lib/api/apiClient';
import { getSessionScopeVersion } from '@/lib/auth/sessionScope';
import type { ProductOpsSignal } from '../utils/productManagementViewModel';

export async function loadProductCardSignals(
  accountId: number,
  productIds: number[],
  cancelled: () => boolean = () => false,
): Promise<Record<number, ProductOpsSignal>> {
  if (!Number.isSafeInteger(accountId) || accountId <= 0) throw new Error('Workspace required');
  const ids = [...new Set(productIds)];
  if (ids.some(id => !Number.isSafeInteger(id) || id <= 0)) throw new Error('Invalid product');
  const epoch = getSessionScopeVersion();
  const result: Record<number, ProductOpsSignal> = {};
  for (let offset = 0; offset < ids.length; offset += 100) {
    if (cancelled() || epoch !== getSessionScopeVersion()) return {};
    const batch = ids.slice(offset, offset + 100);
    const response = await authFetch(`${API_URLS.products}/card-summaries`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ accountId, productIds: batch }),
    });
    if (!response.ok) throw Object.assign(new Error('Product summaries unavailable'), { status: response.status });
    const data = await response.json();
    if (cancelled() || epoch !== getSessionScopeVersion()) return {};
    if (data.accountId !== accountId || !Array.isArray(data.items)) throw new Error('Summary workspace mismatch');
    for (const item of data.items) {
      if (!batch.includes(item.productId)) throw new Error('Summary product mismatch');
      result[item.productId] = {
        pendingInvitations: item.invitationsLoaded ? Number(item.pendingInvitations) : 0,
        invitationsLoaded: item.invitationsLoaded === true,
        gitlabConnections: Number(item.gitlabConnections),
        activeGitlabConnections: Number(item.activeGitlabConnections),
        gitlabLoaded: item.gitlabLoaded === true,
        gitlabProjectNames: Array.isArray(item.gitlabProjectNames) ? item.gitlabProjectNames : [],
      };
    }
  }
  return result;
}
