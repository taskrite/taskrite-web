import React from 'react';
import type { ProductRoleCatalogItem } from '@/config/productRoles';
import { useLatestRequest, type useAsyncScope } from '@/hooks/useAsyncScope';
import { errorStatus } from '@/lib/api/errorShape';
import { fetchProductTeamResponse } from '../api/productManagementApi';
import { parseTeamMembers } from '../api/productMemberAdapters';
import type { Product, RequestFailure, TeamMember } from '../types';

/** Members of the opened product. `scope` drops responses that arrive after the product or user changed. */
export function useProductTeam(scope: ReturnType<typeof useAsyncScope>, productRoles: ProductRoleCatalogItem[]) {
  const [members, setMembers] = React.useState<TeamMember[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [failure, setFailure] = React.useState<RequestFailure | null>(null);
  const teamRequest = useLatestRequest(scope);

  const fetchTeam = React.useCallback(
    async (product: Product, options?: { background?: boolean }) => {
      const request = teamRequest.begin();
      try {
        // A background refresh (after a save) keeps the current list on screen instead of the loading state,
        // so the page does not collapse and lose its scroll position.
        if (!options?.background) setLoading(true);
        setFailure(null);
        const response = await fetchProductTeamResponse(product.id);
        if (!response.ok) throw Object.assign(new Error('Team access unavailable'), { status: response.status });
        const data = await response.json().catch(() => ({}));
        const team = parseTeamMembers(data, product.id, productRoles);
        if (request.isCurrent()) setMembers(team);
      } catch (error) {
        if (!request.isCurrent()) return;
        setFailure({ status: errorStatus(error) });
        setMembers([]);
      } finally {
        if (request.isCurrent()) setLoading(false);
      }
    },
    [productRoles, teamRequest],
  );

  const clearTeam = React.useCallback(() => setMembers([]), []);
  React.useLayoutEffect(clearTeam, [clearTeam, scope.key]);

  return { members, loading, failure, fetchTeam, clearTeam };
}
