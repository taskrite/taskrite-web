import React from 'react';
import { useAuthorizationScope } from '@/components/feedback/AuthorizationBoundary';
import { useProduct } from '@/context/ProductContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { useAsyncScope } from '@/hooks/useAsyncScope';
import { useAuditLogDetail } from '../hooks/useAuditLogDetail';
import { useAuditLogList } from '../hooks/useAuditLogList';
import { buildAuditLogCopy } from '../utils/auditLogCopy';
import {
  DEPARTMENT_ACTIONS,
  DEPARTMENT_ENTITY_TYPES,
  getActiveAuditFilters,
  PRODUCT_ACTIONS,
  PRODUCT_ENTITY_TYPES,
} from '../utils/auditLogFilters';
import { AuditDetailDrawer } from './audit/AuditDetailDrawer';
import { AuditPagination } from './audit/AuditPagination';
import { AuditEmptyState, AuditErrorState, AuditSkeleton } from './audit/AuditStates';
import { AuditMetrics, AuditScopeSummary } from './audit/AuditSummary';
import { AuditTimeline } from './audit/AuditTimeline';
import { AuditToolbar } from './audit/AuditToolbar';

type Props = {
  productId: number;
  departmentId?: number | null;
  departmentName?: string;
  scopeType?: 'product' | 'department';
  theme: 'light' | 'dark';
  locale: string;
};

/** Audit history of a product, or of one of its departments. */
export default function ProductAuditLogTab({
  productId,
  departmentId,
  departmentName,
  scopeType = 'product',
  theme,
  locale,
}: Props) {
  const workspace = getWorkspaceStyles(theme);
  const isDepartmentScope = scopeType === 'department';
  const copy = React.useMemo(() => buildAuditLogCopy(locale, isDepartmentScope), [isDepartmentScope, locale]);
  const authorization = useAuthorizationScope();
  const { validationRevision } = useProduct();
  const scope = useAsyncScope(JSON.stringify([authorization, validationRevision, productId, departmentId, scopeType]));
  const target = { productId, departmentId: isDepartmentScope ? departmentId || undefined : null };
  const detail = useAuditLogDetail({ ...target, scope, copy });
  const list = useAuditLogList({ ...target, scopeKey: scope.key, copy, onAccessDenied: detail.close });

  const { items, summary, loading, error } = list;
  const activeFilters = getActiveAuditFilters(list.filters, copy);
  const openItem = detail.item;
  const loaded = !loading && !error;

  return (
    <section className="space-y-4">
      {isDepartmentScope && (
        <AuditScopeSummary
          departmentName={departmentName}
          lastEventAt={summary.lastEventAt || summary.lastActivity || items[0]?.createdAt || null}
          copy={copy}
          theme={theme}
        />
      )}

      <AuditMetrics summary={summary} copy={copy} theme={theme} />

      <AuditToolbar
        filters={list.filters}
        onChange={list.changeFilters}
        actionOptions={isDepartmentScope ? DEPARTMENT_ACTIONS : PRODUCT_ACTIONS}
        entityOptions={isDepartmentScope ? DEPARTMENT_ENTITY_TYPES : PRODUCT_ENTITY_TYPES}
        activeFilters={activeFilters}
        onClear={list.clearFilters}
        loading={loading}
        onRefresh={list.refresh}
        copy={copy}
        theme={theme}
      />

      <div className={`overflow-hidden rounded-[18px] border ${workspace.surface}`}>
        {error ? <AuditErrorState message={error} onRetry={list.refresh} copy={copy} theme={theme} /> : null}
        {loading ? <AuditSkeleton theme={theme} /> : null}
        {loaded && items.length === 0 ? (
          <AuditEmptyState filtered={activeFilters.length > 0} onClear={list.clearFilters} copy={copy} theme={theme} />
        ) : null}
        {loaded && items.length > 0 ? (
          <AuditTimeline
            items={items}
            selectedId={detail.detail?.id ?? null}
            departmentName={departmentName}
            onOpen={item => void detail.open(item)}
            copy={copy}
            locale={locale}
            theme={theme}
          />
        ) : null}
      </div>

      {loaded && list.totalCount > 0 ? (
        <AuditPagination
          page={list.page}
          pageSize={list.pageSize}
          totalCount={list.totalCount}
          totalPages={list.totalPages}
          onPageChange={list.setPage}
          onPageSizeChange={list.setPageSize}
          copy={copy}
          theme={theme}
        />
      ) : null}

      {openItem ? (
        <AuditDetailDrawer
          selected={detail.detail}
          detailLoading={detail.loading}
          detailError={detail.error}
          departmentName={departmentName}
          onClose={detail.close}
          onRetry={() => void detail.open(openItem)}
          copy={copy}
          locale={locale}
          theme={theme}
        />
      ) : null}
    </section>
  );
}
