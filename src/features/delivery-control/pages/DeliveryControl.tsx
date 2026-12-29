import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import EnterpriseState from '@/components/feedback/EnterpriseState';
import {
  EnterpriseCard,
  EnterpriseMetaPill,
  EnterpriseModal,
  EnterprisePageFrame,
} from '@/components/layout/EnterpriseShell';
import { WorkspaceButton } from '@/components/ui/WorkspaceUI';
import { useAuth } from '@/context/AuthContext';
import { useI18n } from '@/context/LanguageContext';
import { useProduct } from '@/context/ProductContext';
import { useTheme } from '@/context/ThemeContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { scopeTrail } from '@/hooks/useScopeTrail';
import type { DeliveryItem } from '../api/deliveryControlApi';
import { ActiveFilterChips } from '../components/ActiveFilterChips';
import { DeliveryInspector } from '../components/DeliveryInspector';
import { DeliveryMetrics } from '../components/DeliveryMetrics';
import { DeliveryToolbar } from '../components/DeliveryToolbar';
import { DueWindowPicker } from '../components/DueWindowPicker';
import { EmptyWorklist } from '../components/EmptyWorklist';
import { QuickViews } from '../components/QuickViews';
import { WorkCardList } from '../components/WorkCardList';
import { WorklistPager } from '../components/WorklistPager';
import { WorkTable } from '../components/WorkTable';
import { useDeliveryData } from '../hooks/useDeliveryData';
import { useDeliveryFilters } from '../hooks/useDeliveryFilters';
import { useDeliveryScope } from '../hooks/useDeliveryScope';
import { useDeliverySelection } from '../hooks/useDeliverySelection';
import { useMobileViewport } from '../hooks/useMobileViewport';
import { deliveryDate } from '../utils/riskModel';
import { isSameItem, workItemDrawerSearch } from '../utils/workItem';
import './DeliveryControl.css';
import '@/styles/EnterpriseWorkspace.css';

const LOADING_ROWS = [0, 1, 2, 3, 4, 5, 6, 7];
const LOADING_ROW_TONE = { light: 'bg-slate-100', dark: 'bg-slate-800/70' };

export default function DeliveryControl() {
  const navigate = useNavigate();
  const location = useLocation();
  const { currentProductId, currentProduct, currentAccountName, validationRevision } = useProduct();
  const { user } = useAuth();
  const { t, locale } = useI18n();
  const { theme } = useTheme();
  const workspace = getWorkspaceStyles(theme);
  const mobile = useMobileViewport();

  const scope = useDeliveryScope();
  const { filters, query, changeFilters, clearFilters, typeSearch, page, setPage, changePageSize } = useDeliveryFilters(
    scope.key,
  );
  const { data, loading, error, reload } = useDeliveryData(currentProductId, query, scope);
  const { items, selectedItem, selectionLost, select, inspect, dialogOpen, closeDialog } = useDeliverySelection({
    data,
    loading,
    mobile,
    scopeKey: scope.key,
    page,
    setPage,
  });

  const scopeCrumbs = scopeTrail(currentAccountName, currentProduct);
  const frame = {
    theme,
    className: 'delivery-workspace',
    title: t('deliveryWorkspace.title'),
    description: t('deliveryWorkspace.subtitle'),
    breadcrumb: [
      ...(scopeCrumbs.length ? scopeCrumbs : [t('todos.breadcrumbWorkspace')]),
      t('deliveryWorkspace.title'),
    ],
  };

  if (!currentProductId)
    return (
      <EnterprisePageFrame {...frame}>
        <EnterpriseState
          variant="empty"
          title={t('deliveryControl.noProductTitle')}
          description={t('deliveryControl.noProductDescription')}
        />
      </EnterprisePageFrame>
    );
  if (!data)
    return (
      <EnterprisePageFrame {...frame}>
        {loading || !error ? (
          <EnterpriseState
            variant="loading"
            title={t('deliveryControl.loadingTitle')}
            description={t('deliveryControl.loadingDescription')}
          />
        ) : (
          <EnterpriseState
            variant="error"
            title={t('deliveryControl.error')}
            description={error}
            actions={
              <WorkspaceButton type="button" theme={theme} onClick={reload}>
                {t('deliveryWorkspace.refresh')}
              </WorkspaceButton>
            }
          />
        )}
      </EnterprisePageFrame>
    );

  const { decisionTracking, followUps } = data.capabilities;

  /** Opens the task or ticket drawer over this page and hands it what the overview already knows. */
  const open = (item: DeliveryItem, comment = false) => {
    // An item that is being replaced or already gone must not open with outdated data.
    if (loading || !items.some(row => isSameItem(row, item))) return;
    closeDialog();
    navigate(
      {
        pathname: location.pathname,
        search: workItemDrawerSearch(location.search, currentProductId, item, comment),
      },
      { state: { deliveryContext: { productId: currentProductId, item, validationRevision, followUps } } },
    );
  };

  const worklist = {
    items,
    selectedItem,
    onInspect: inspect,
    onOpen: open,
    userId: user?.userId,
    followUps,
  };
  const inspector = (
    <DeliveryInspector
      item={selectedItem}
      onOpen={open}
      productId={currentProductId}
      userId={user?.userId}
      followUps={followUps}
    />
  );

  const renderWorklist = () => {
    if (loading)
      return (
        <div role="status" aria-label={t('deliveryControl.loadingTitle')} className="animate-pulse space-y-2 p-4">
          {LOADING_ROWS.map(row => (
            <div key={row} className={`h-12 rounded-md ${LOADING_ROW_TONE[theme]}`} />
          ))}
        </div>
      );
    if (items.length === 0) return <EmptyWorklist filters={filters} onClear={clearFilters} />;
    return mobile ? <WorkCardList {...worklist} /> : <WorkTable {...worklist} onSelect={select} />;
  };

  return (
    <EnterprisePageFrame
      {...frame}
      meta={
        <EnterpriseMetaPill theme={theme}>
          {t('deliveryWave.evaluated', { date: deliveryDate(data.evaluatedAt, locale) })}
        </EnterpriseMetaPill>
      }
      actions={
        <>
          <DueWindowPicker days={filters.dueWindowDays} onChange={dueWindowDays => changeFilters({ dueWindowDays })} />
          <WorkspaceButton type="button" theme={theme} disabled={loading} onClick={reload}>
            {t('deliveryWorkspace.refresh')}
          </WorkspaceButton>
        </>
      }
    >
      <DeliveryMetrics summary={data.summary} filters={filters} onChange={changeFilters} />
      <p className="delivery-scope">{t('deliveryWave.scope')}</p>
      <QuickViews active={filters.quickView} decisionTracking={decisionTracking} onChange={changeFilters} />

      <EnterpriseCard theme={theme} className="mt-3 overflow-hidden rounded-md border">
        <DeliveryToolbar filters={filters} onChange={changeFilters} onSearch={typeSearch} onClear={clearFilters} />
        <ActiveFilterChips filters={filters} onChange={changeFilters} />

        {selectionLost && (
          <p role="status" className={`px-4 py-2 text-xs ${workspace.textSecondary}`}>
            {t('deliveryWorkspace.emptyNoSelection')}
          </p>
        )}

        <div className="delivery-layout">
          <div className="min-w-0" aria-busy={loading}>
            <header className="delivery-list-heading">
              <h2>{t('deliveryWave.worklist')}</h2>
              <span role="status">
                {!loading && t('deliveryWave.listCount', { count: data.items.totalCount.toLocaleString(locale) })}
              </span>
            </header>
            {renderWorklist()}
            {!loading && <WorklistPager data={data.items} onPage={setPage} onSize={changePageSize} />}
          </div>

          {!mobile && <div className="delivery-inspector-rail">{inspector}</div>}
        </div>
      </EnterpriseCard>

      {mobile && selectedItem && (
        <EnterpriseModal
          theme={theme}
          open={dialogOpen}
          onClose={closeDialog}
          ariaLabel={t('deliveryWave.insights')}
          className="delivery-mobile-inspector max-w-md"
        >
          <button
            type="button"
            className="delivery-inspector-close"
            aria-label={t('deliveryWave.closeInsights')}
            onClick={closeDialog}
          >
            ×
          </button>
          {inspector}
        </EnterpriseModal>
      )}
    </EnterprisePageFrame>
  );
}
