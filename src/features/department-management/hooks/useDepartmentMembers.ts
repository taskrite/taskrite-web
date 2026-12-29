import React from 'react';
import type { useAsyncScope } from '@/hooks/useAsyncScope';
import { errorStatus } from '@/lib/api/errorShape';
import { parseDepartmentMembers } from '../api/departmentAdapters';
import { fetchDepartmentMembersResponse } from '../api/departmentApi';
import type { DepartmentMember, RequestFailure } from '../types';

/** Members of the opened department. */
export function useDepartmentMembers({
  productId,
  scope,
}: {
  productId: number | null;
  scope: ReturnType<typeof useAsyncScope>;
}) {
  const [members, setMembers] = React.useState<DepartmentMember[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [failure, setFailure] = React.useState<RequestFailure | null>(null);
  const latestRequest = React.useRef(0);

  React.useLayoutEffect(() => {
    latestRequest.current += 1;
    setMembers([]);
  }, [scope.key]);

  const fetchMembers = React.useCallback(
    async (targetDepartmentId: number) => {
      if (!productId) return;
      const request = ++latestRequest.current;
      const ownsScope = scope.capture();
      const isCurrent = () => ownsScope() && request === latestRequest.current;
      try {
        setLoading(true);
        setFailure(null);
        setMembers([]);
        const response = await fetchDepartmentMembersResponse(productId, targetDepartmentId);
        if (!response.ok)
          throw Object.assign(new Error('Failed to fetch department users'), { status: response.status });
        const data = await response.json();
        if (isCurrent()) setMembers(parseDepartmentMembers(data, targetDepartmentId));
      } catch (error) {
        if (!isCurrent()) return;
        setMembers([]);
        setFailure({ status: errorStatus(error) });
      } finally {
        if (isCurrent()) setLoading(false);
      }
    },
    [scope, productId],
  );

  const clearMembers = React.useCallback(() => setMembers([]), []);

  /** Hides the members and shows `status` instead, after the server refused access to the department. */
  const revoke = (status: number) => {
    setMembers([]);
    setFailure({ status });
  };

  return { members, loading, failure, fetchMembers, clearMembers, revoke };
}
