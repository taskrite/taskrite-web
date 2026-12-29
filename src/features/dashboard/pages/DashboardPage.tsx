import React from 'react';
import { useAuth } from '@/context/AuthContext';
import { useI18n } from '@/context/LanguageContext';
import { useProduct } from '@/context/ProductContext';
import { useTheme } from '@/context/ThemeContext';
import { useWorkspaceExperience } from '@/context/WorkspaceExperienceContext';
import {
  buildDashboardViewModel,
  buildDefaultPreferences,
  layoutToPreferences,
  type DashboardDepartment,
  type DashboardWidgetPreference,
} from '@/features/dashboard';
import FirstWorkGuide from '@/features/onboarding/components/FirstWorkGuide';
import { createTicketHref } from '@/features/support-tickets/utils/createTicketIntent';
import { canOfferTaskCreation, createTaskHref } from '@/features/task-management/utils/editor/createTaskIntent';
import { field } from '@/lib/api/payload';
import DashboardMetricContext from '../components/DashboardMetricContext';
import {
  DashboardLoadError,
  DashboardPageCanvas,
  DashboardSkeleton,
  DashboardStatsError,
  NoProductMessage,
} from '../components/DashboardPageStates';
import { DepartmentDashboardV2 } from '../components/DepartmentDashboard';
import { DepartmentSelector } from '../components/DepartmentSelector';
import { useDashboardData } from '../hooks/useDashboardData';
import { useDashboardLayout } from '../hooks/useDashboardLayout';
import { useDashboardNavigation } from '../hooks/useDashboardNavigation';
import { useDashboardRefreshTriggers } from '../hooks/useDashboardRefreshTriggers';
import { useDashboardScope } from '../hooks/useDashboardScope';
import { useProfileDisplayName } from '../hooks/useProfileDisplayName';
import { useSaveDashboardLayout } from '../hooks/useSaveDashboardLayout';
import { useUnsavedChangesGuard } from '../hooks/useUnsavedChangesGuard';
import { composeDefaultDashboard } from '../utils/dashboardComposition';
import { dashboardProfilePreferences } from '../utils/dashboardPersonalization';
import { buildPageCopy } from '../utils/pageCopy';
import { dashboardEligibleKeys } from '../utils/widgetEligibility';

const GENERAL_DEPARTMENT: DashboardDepartment = {
  id: null,
  name: 'General',
  code: 'GENERAL',
  description: 'Safe default workspace',
  isActive: true,
  isPrimary: true,
};

export default function DashboardPage() {
  const { theme } = useTheme();
  const { locale } = useI18n();
  const localeCode = locale === 'tr' ? 'tr' : 'en';
  const { user } = useAuth();
  const { currentProductId, currentProduct, currentAccountId, validationRevision } = useProduct();
  const { authorizationStatus, isRestrictedSupportUser, productRoleName } = useWorkspaceExperience();
  const { openTask, openTasks, openSupport } = useDashboardNavigation();

  const scope = useDashboardScope({
    userId: user?.userId,
    accountId: currentAccountId,
    productId: currentProductId,
  });
  const { identityScope, departmentId } = scope;
  const displayName = useProfileDisplayName(currentProductId, identityScope);
  const layout = useDashboardLayout(localeCode);
  const { stored, draft, editing } = layout;
  const dashboard = useDashboardData({ scope, locale, layout });
  const { context, data, hasStats, load, refreshing, revalidating } = dashboard;

  const copy = React.useMemo(() => buildPageCopy(localeCode, displayName, new Date()), [localeCode, displayName]);
  const activeDepartment = context?.activeDepartment ?? GENERAL_DEPARTMENT;
  const permissions = React.useMemo(() => context?.permissions ?? [], [context?.permissions]);
  const accessibleWidgetKeys = React.useMemo(() => dashboardEligibleKeys(context, data), [context, data]);

  const layoutStorageKey = `taskrite:dashboard-layout:${user?.userId ?? ''}:${currentAccountId ?? ''}:${currentProductId ?? ''}:${activeDepartment.code}`;
  useDashboardRefreshTriggers({
    productId: currentProductId,
    identityScope,
    validationRevision,
    layoutStorageKey,
    editing,
    load,
    setRevalidating: dashboard.setRevalidating,
    onLayoutConflict: layout.reportConflict,
  });
  useUnsavedChangesGuard(layout.hasUnsavedChanges);
  const saveLayout = useSaveDashboardLayout({
    layout,
    scope,
    departmentCode: activeDepartment.code,
    storageKey: layoutStorageKey,
    onAccessDenied: () => dashboard.denyAccess(copy.errorTitle),
  });

  const viewModel = React.useMemo(
    () =>
      buildDashboardViewModel({
        dashboardData: data,
        locale: localeCode,
        user,
        navigateToTaskDetail: openTask,
        navigateToSupportTicket: openSupport,
      }),
    [data, localeCode, openSupport, openTask, user],
  );

  if (!currentProductId) {
    return (
      <DashboardPageCanvas theme={theme}>
        <NoProductMessage theme={theme} copy={copy} />
      </DashboardPageCanvas>
    );
  }

  const isAuthorized = authorizationStatus === 'authorized';
  // With confirmed access the page header is shown while the statistics are loading or have failed.
  const showsHeaderOnly = !hasStats && dashboard.hasConfirmedContext && isAuthorized && !dashboard.error;
  if (!showsHeaderOnly && (dashboard.loading || (!hasStats && !dashboard.error))) {
    return (
      <DashboardPageCanvas theme={theme}>
        <DashboardSkeleton theme={theme} copy={copy} />
      </DashboardPageCanvas>
    );
  }
  if (dashboard.error && !data) {
    return (
      <DashboardPageCanvas theme={theme}>
        <DashboardLoadError
          theme={theme}
          copy={copy}
          message={dashboard.error}
          onRetry={() => void load({ refresh: true })}
        />
      </DashboardPageCanvas>
    );
  }

  const renderBodyStatus = () => {
    if (!showsHeaderOnly) return undefined;
    if (!dashboard.statsError) return <DashboardSkeleton theme={theme} copy={copy} />;
    return (
      <DashboardStatsError
        theme={theme}
        copy={copy}
        message={dashboard.statsError}
        retrying={refreshing}
        onRetry={() => void load({ statsOnly: true })}
      />
    );
  };

  const arrange = (preferences: DashboardWidgetPreference[]) =>
    composeDefaultDashboard(preferences, data, activeDepartment);
  // Nothing stored yet: the widgets are arranged by their content until the user customizes them.
  const usesContentLayout = stored.version === 0 && !stored.inherited;
  const restoreDefaultLayout = () => {
    const defaultLayout = context?.defaultLayout;
    layout.changeDraft({
      preferences: arrange(
        defaultLayout
          ? layoutToPreferences(defaultLayout)
          : buildDefaultPreferences(activeDepartment, permissions, accessibleWidgetKeys),
      ),
      rowHeight: field(defaultLayout, 'rowHeight', 'RowHeight') === 48 ? 48 : 64,
    });
  };

  const accessPending = revalidating || !isAuthorized;
  const departments = context?.departments ?? [];
  const canCreateTask =
    !isRestrictedSupportUser && canOfferTaskCreation(authorizationStatus, productRoleName, currentProductId);

  return (
    <div aria-busy={accessPending || undefined}>
      {layout.message && (
        <p
          role="alert"
          className="mx-6 mt-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100"
        >
          {layout.message}
        </p>
      )}
      {revalidating && (
        <p role="status" className="px-6 py-3 text-sm">
          {copy.loading}
        </p>
      )}
      <div
        inert={accessPending || undefined}
        aria-hidden={accessPending || undefined}
        style={accessPending ? { visibility: 'hidden' } : undefined}
      >
        <DepartmentDashboardV2
          theme={theme}
          locale={localeCode}
          copy={copy}
          headerInfo={
            hasStats ? (
              <DashboardMetricContext data={data} department={activeDepartment.name} loadedAt={dashboard.loadedAt} />
            ) : undefined
          }
          departmentSelector={
            departments.length > 1 ? (
              <DepartmentSelector
                locale={localeCode}
                departments={departments}
                value={departmentId}
                disabled={editing || layout.saving}
                onChange={scope.setDepartmentId}
              />
            ) : undefined
          }
          onboarding={hasStats && !editing ? <FirstWorkGuide key={identityScope} /> : undefined}
          bodyStatus={renderBodyStatus()}
          activeDepartment={activeDepartment}
          permissions={permissions}
          accessibleWidgetKeys={accessibleWidgetKeys}
          recommendedWidgetKeys={context?.eligibleWidgets
            ?.filter(widget => widget.isRecommended)
            .map(widget => widget.key)}
          dashboardData={data}
          viewModel={viewModel}
          productName={currentProduct}
          productId={currentProductId}
          preferences={editing ? draft.preferences : stored.preferences}
          rowHeight={editing ? draft.rowHeight : stored.rowHeight}
          contentDefaultLayout={!editing && usesContentLayout}
          canCustomize={hasStats && context?.canCustomize === true}
          editing={editing}
          saving={layout.saving}
          saveStatus={layout.saveStatus}
          hasUnsavedChanges={layout.hasUnsavedChanges}
          onCustomize={() => layout.startEditing(usesContentLayout ? arrange(stored.preferences) : stored.preferences)}
          onPreferencesChange={preferences => layout.changeDraft({ preferences })}
          onSaveLayout={saveLayout}
          onCancelEdit={layout.cancelEditing}
          onResetLayout={restoreDefaultLayout}
          onFitLayout={() => layout.changeDraft({ preferences: arrange(draft.preferences), rowHeight: 48 })}
          onProfileApply={profile =>
            layout.changeDraft({
              preferences: arrange(dashboardProfilePreferences(draft.preferences, accessibleWidgetKeys, profile)),
              rowHeight: 48,
            })
          }
          period={scope.period}
          onPeriodChange={editing ? undefined : scope.setPeriod}
          refreshing={refreshing || dashboard.loading}
          onRefresh={() => void load({ refresh: true, authorization: true, layout: !editing })}
          taskCreateHref={canCreateTask ? createTaskHref(currentProductId) : undefined}
          ticketCreateHref={isAuthorized ? createTicketHref(currentProductId) : undefined}
          canOpenCalendar={isAuthorized && !isRestrictedSupportUser}
          onOpenTasks={openTasks}
          onOpenTask={openTask}
          onOpenSupport={openSupport}
        />
      </div>
    </div>
  );
}
