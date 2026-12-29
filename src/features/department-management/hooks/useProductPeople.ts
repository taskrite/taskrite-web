import React from 'react';
import { fetchProductTeamResponse } from '@/features/product-management/api/productManagementApi';
import type { useAsyncScope } from '@/hooks/useAsyncScope';
import { errorStatus } from '@/lib/api/errorShape';
import { parseProductUser } from '../api/departmentAdapters';
import { fetchProductUsersResponse } from '../api/departmentApi';
import type { ProductUser, RequestFailure } from '../types';

const requestError = (response: Response) =>
  Object.assign(new Error('Failed to fetch product users'), { status: response.status });

/** People of the product; the team list is preferred because only it carries roles. */
export function useProductPeople(productId: number | null, scope: ReturnType<typeof useAsyncScope>) {
  const [users, setUsers] = React.useState<ProductUser[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [failure, setFailure] = React.useState<RequestFailure | null>(null);
  const latestRequest = React.useRef(0);

  React.useLayoutEffect(() => {
    latestRequest.current += 1;
    setUsers([]);
    setFailure(null);
  }, [scope.key]);

  const fetchPeople = React.useCallback(async () => {
    if (!productId) return;
    const ownsScope = scope.capture();
    const request = ++latestRequest.current;
    const isCurrent = () => ownsScope() && request === latestRequest.current;
    setLoading(true);
    setFailure(null);
    try {
      const team = await fetchProductTeamResponse(productId);
      if (!isCurrent()) return;
      if (team.status === 401 || team.status === 403) throw requestError(team);
      const response = team.ok ? team : await fetchProductUsersResponse(productId);
      if (!response.ok) throw requestError(response);
      const data = await response.json();
      if (!isCurrent()) return;
      const rows = team.ok ? (data?.members ?? data) : (data?.users ?? data);
      if (!Array.isArray(rows)) throw new Error('Unexpected product user list');
      setUsers(rows.map(parseProductUser));
    } catch (error) {
      if (!isCurrent()) return;
      setUsers([]);
      setFailure({ status: errorStatus(error) });
    } finally {
      if (isCurrent()) setLoading(false);
    }
  }, [scope, productId]);

  return { users, loading, failure, fetchPeople };
}

export type ProductPeople = ReturnType<typeof useProductPeople>;
