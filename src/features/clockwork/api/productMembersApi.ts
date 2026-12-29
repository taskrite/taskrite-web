import API_URLS from '@/config/apiConfig';
import { authFetch } from '@/lib/api/apiClient';
import { parseProductMembers } from '../utils/members';

export async function fetchProductMembers(productId: number) {
  const response = await authFetch(API_URLS.productTeam(productId));
  if (!response.ok) throw Object.assign(new Error('Failed to fetch product users'), { status: response.status });
  return parseProductMembers(await response.json());
}
