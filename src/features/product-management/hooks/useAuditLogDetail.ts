import React from 'react';
import { useLatestRequest, type useAsyncScope } from '@/hooks/useAsyncScope';
import { AuditAccessDeniedError, fetchAuditLogDetail } from '../api/auditLogApi';
import type { ProductAuditLogDetail, ProductAuditLogListItem } from '../types';
import type { AuditLogCopy } from '../utils/auditLogCopy';
import { redactAuditDetail } from '../utils/redactAuditDetail';

/** The event opened in the drawer. `departmentId` is undefined while the department is not known. */
export function useAuditLogDetail({
  productId,
  departmentId,
  scope,
  copy,
}: {
  productId: number;
  departmentId: number | null | undefined;
  scope: ReturnType<typeof useAsyncScope>;
  copy: AuditLogCopy;
}) {
  const [item, setItem] = React.useState<ProductAuditLogListItem | null>(null);
  const [detail, setDetail] = React.useState<ProductAuditLogDetail | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const request = useLatestRequest(scope);

  const close = React.useCallback(() => {
    request.cancel();
    setDetail(null);
    setItem(null);
    setLoading(false);
    setError(null);
  }, [request]);

  React.useLayoutEffect(() => {
    close();
  }, [scope.key, close]);

  const open = async (nextItem: ProductAuditLogListItem) => {
    if (departmentId === undefined) return;
    const current = request.begin();
    setItem(nextItem);
    setDetail(null);
    setLoading(true);
    setError(null);
    try {
      const loaded = await fetchAuditLogDetail({ productId, departmentId }, nextItem.id);
      if (current.isCurrent()) setDetail(redactAuditDetail(loaded));
    } catch (failure) {
      if (current.isCurrent())
        setError(failure instanceof AuditAccessDeniedError ? copy.permissionDenied : copy.detailError);
    } finally {
      if (current.isCurrent()) setLoading(false);
    }
  };

  return { item, detail, loading, error, open, close };
}
