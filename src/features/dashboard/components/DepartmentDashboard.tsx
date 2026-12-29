import React from 'react';
import { noCompactor, ResponsiveGridLayout, verticalCompactor } from 'react-grid-layout';
// Grid styles load only with the dashboards that use the grid, not in the startup bundle.
import 'react-grid-layout/css/styles.css';
import 'react-resizable/css/styles.css';
import AssignmentOutlinedIcon from '@/components/icons/material/AssignmentOutlined';
import CalendarMonthOutlinedIcon from '@/components/icons/material/CalendarMonthOutlined';
import SupportAgentOutlinedIcon from '@/components/icons/material/SupportAgentOutlined';
import { QuickTaskDialog } from '@/features/task-management/components/editor/QuickTaskDialog';
import { getT } from '@/i18n';
import { useDashboardLayoutEditing } from '../hooks/useDashboardLayoutEditing';
import { useDashboardWidgets, type DashboardWidgets } from '../hooks/useDashboardWidgets';
import { useDisplayLayout } from '../hooks/useDisplayLayout';
import { useElementWidth } from '../hooks/useElementWidth';
import { useUpdatedLabel } from '../hooks/useUpdatedLabel';
import { useWidgetMenu } from '../hooks/useWidgetMenu';
import type {
  DashboardData,
  DashboardDepartment,
  DashboardPeriod,
  DashboardWidgetDefinition,
  DashboardWidgetPreference,
} from '../types';
import type { DashboardCopy } from '../utils/dashboardCopy';
import { gridGap } from '../utils/dashboardComposition';
import { dashboardRole } from '../utils/dashboardRole';
import type { DashboardProfile } from '../utils/dashboardPersonalization';
import type { DashboardViewModel } from '../utils/dashboardViewModel';
import { GRID_BREAKPOINTS, GRID_COLUMNS_BY_BREAKPOINT } from '../utils/gridBreakpoints';
import { toGridLayout } from '../utils/layoutEditing';
import { buildStatusLine } from '../utils/statusLine';
import { getDefaultWidgetGrid } from '../utils/widgetGrid';
import { CustomizeBanner } from './CustomizeBanner';
import { CustomizePanel, type PanelWidget } from './CustomizePanel';
import type { DashboardCreateAction } from './DashboardCreateMenu';
import { DashboardHeader } from './DashboardHeader';
import { DashboardWidgetContent, type WidgetContext } from './DashboardWidgetContent';
import { WidgetBoundary, WidgetViewport } from './DashboardWidgetState';
import type { ThemeMode } from './toneClasses';
import { WidgetSettings } from './WidgetSettings';
import './departmentDashboard.css';

// Widgets whose absence the customize panel explains: they depend on the user's role, not on preference.
const ROLE_SCOPED_WIDGETS = [
  'my-work',
  'active-sprint',
  'delivery-rhythm',
  'support-queue',
  'team-capacity',
  'team-weekly',
];

type DepartmentDashboardProps = {
  theme: ThemeMode;
  locale: 'tr' | 'en';
  copy: DashboardCopy;
  headerInfo?: React.ReactNode;
  onboarding?: React.ReactNode;
  /** Replaces the widgets while they cannot be shown (loading, failed statistics). */
  bodyStatus?: React.ReactNode;
  departmentSelector?: React.ReactNode;

  activeDepartment: DashboardDepartment;
  permissions: string[];
  accessibleWidgetKeys?: string[] | null;
  recommendedWidgetKeys?: string[];
  dashboardData: DashboardData | null;
  viewModel: DashboardViewModel;
  productName?: string;
  /** Needed by widgets that load their own data (today's calendar). */
  productId?: number;

  preferences: DashboardWidgetPreference[];
  rowHeight?: 48 | 64;
  contentDefaultLayout?: boolean;
  canCustomize?: boolean;
  editing?: boolean;
  saving?: boolean;
  saveStatus?: 'saved' | 'error' | null;
  hasUnsavedChanges?: boolean;
  onCustomize: () => void;
  onPreferencesChange?: (preferences: DashboardWidgetPreference[]) => void;
  onSaveLayout?: () => void;
  onCancelEdit?: () => void;
  onResetLayout?: () => void;
  onFitLayout?: () => void;
  onProfileApply?: (profile: DashboardProfile) => void;

  period?: DashboardPeriod;
  onPeriodChange?: (period: DashboardPeriod) => void;
  refreshing: boolean;
  onRefresh: () => void;
  taskCreateHref?: string;
  ticketCreateHref?: string;
  canOpenCalendar?: boolean;
  onOpenTasks: () => void;
  onOpenTask?: (taskId: string) => void;
  onOpenSupport: (ticketId?: string) => void;
};

export function DepartmentDashboardV2({
  theme,
  locale,
  copy,
  headerInfo,
  onboarding,
  bodyStatus,
  departmentSelector,
  activeDepartment,
  permissions,
  accessibleWidgetKeys,
  recommendedWidgetKeys,
  dashboardData,
  productName,
  productId,
  preferences,
  rowHeight = 64,
  contentDefaultLayout = false,
  canCustomize = true,
  editing = false,
  saving = false,
  saveStatus,
  hasUnsavedChanges = false,
  onCustomize,
  onPreferencesChange,
  onSaveLayout,
  onCancelEdit,
  onResetLayout,
  onFitLayout,
  onProfileApply,
  period: controlledPeriod,
  onPeriodChange,
  refreshing,
  onRefresh,
  taskCreateHref,
  ticketCreateHref,
  canOpenCalendar = true,
  onOpenTasks,
  onOpenTask,
  onOpenSupport,
}: DepartmentDashboardProps) {
  const gridRef = React.useRef<HTMLDivElement | null>(null);
  const menu = useWidgetMenu();
  const closeMenu = menu.close;
  const [panelOpen, setPanelOpen] = React.useState(false);
  const [localPeriod, setLocalPeriod] = React.useState<DashboardPeriod>('week');
  React.useEffect(() => {
    setPanelOpen(editing);
    if (!editing) closeMenu();
  }, [editing, closeMenu]);

  const dashboardWidgets = useDashboardWidgets({
    locale,
    department: activeDepartment,
    permissions,
    accessibleWidgetKeys,
    recommendedWidgetKeys,
    preferences,
    data: dashboardData,
    arrangeByContent: contentDefaultLayout && !editing,
  });
  const { eligibleByKey, preferenceByKey, visibleWidgets } = dashboardWidgets;
  const canSeeTasks = eligibleByKey.has('my-work');
  const canSeeSupport = eligibleByKey.has('support-queue');
  const capabilities = dashboardData?.capabilities;
  const showTaskMetrics = capabilities ? capabilities.includes('dashboard.tasks.view') : canSeeTasks;
  const showSupport = capabilities ? capabilities.includes('dashboard.support.view') : canSeeSupport;
  const role = dashboardRole(capabilities, new Set(eligibleByKey.keys()));
  // A department manager keeps the KPIs of their own work; the chip names the department role.
  const roleKey = role !== 'manager' && capabilities?.includes('dashboard.department.lead') ? 'departmentLead' : role;

  const gridWidth = useElementWidth(gridRef);
  const canEditGrid = editing && !saving && gridWidth >= GRID_BREAKPOINTS.lg;
  const gridLayout = React.useMemo(
    () => toGridLayout(visibleWidgets, preferenceByKey),
    [preferenceByKey, visibleWidgets],
  );
  const layoutEditing = useDashboardLayoutEditing({
    widgets: dashboardWidgets,
    gridLayout,
    recommendedWidgetKeys,
    rowHeight,
    canEditGrid,
    onChange: onPreferencesChange,
    onMenuActionDone: closeMenu,
  });

  // New task opens the quick dialog in place, like the top bar; the full form stays one click away in it.
  const [quickTaskOpen, setQuickTaskOpen] = React.useState(false);
  const openQuickTask = productId ? () => setQuickTaskOpen(true) : undefined;
  const newTaskHref = canSeeTasks ? taskCreateHref : undefined;
  const newTicketHref = canSeeSupport ? ticketCreateHref : undefined;
  const createActions: DashboardCreateAction[] = [];
  if (newTaskHref) {
    createActions.push({
      label: copy.newTask,
      path: newTaskHref,
      icon: <AssignmentOutlinedIcon />,
      onSelect: openQuickTask,
    });
  }
  if (newTicketHref) {
    createActions.push({ label: copy.newTicket, path: newTicketHref, icon: <SupportAgentOutlinedIcon /> });
  }
  if (canOpenCalendar) {
    createActions.push({ label: copy.openCalendar, path: '/crm/calendar', icon: <CalendarMonthOutlinedIcon /> });
  }

  const { breakpoint, responsiveLayouts, orderedWidgets, compactByGrid } = useDisplayLayout({
    widgets: visibleWidgets,
    gridLayout,
    gridWidth,
    rowHeight,
    editing,
    data: dashboardData,
    department: activeDepartment,
    locale,
    showTaskMetrics,
    showSupport,
    hasCreateMenu: createActions.length > 0,
  });
  const rangeHintId = React.useId();
  const hasPersonalSummary =
    showTaskMetrics && !!dashboardData?.personalWork && visibleWidgets.some(({ key }) => key === 'personal-summary');
  const statusLine = React.useMemo(
    () => buildStatusLine(dashboardData, showTaskMetrics, locale),
    [dashboardData, showTaskMetrics, locale],
  );
  const updatedLabel = useUpdatedLabel(dashboardData, locale);

  const widgetContext: WidgetContext = {
    theme,
    locale,
    copy,
    data: dashboardData,
    role,
    department: activeDepartment,
    productId,
    productName,
    showTaskMetrics,
    showSupport,
    canOpenCalendar,
    taskCreateHref: newTaskHref,
    ticketCreateHref: newTicketHref,
    onNewTask: openQuickTask,
    onOpenTasks,
    onOpenTask,
    onOpenSupport,
  };

  return (
    <div className="min-h-full w-full min-w-0 px-4 py-4 sm:px-6 dashboard-enterprise">
      <div className="dashboard-page-content w-full min-w-0">
        <DashboardHeader
          theme={theme}
          locale={locale}
          copy={copy}
          roleKey={roleKey}
          headerInfo={headerInfo}
          departmentSelector={departmentSelector}
          statusLine={statusLine}
          rangeHintId={hasPersonalSummary ? rangeHintId : undefined}
          updatedLabel={updatedLabel}
          period={controlledPeriod ?? localPeriod}
          onPeriodChange={onPeriodChange ?? setLocalPeriod}
          editing={editing}
          saving={saving}
          refreshing={refreshing}
          onRefresh={onRefresh}
          createActions={createActions}
          canCustomize={canCustomize}
          onCustomize={onCustomize}
        />

        {!bodyStatus && editing ? (
          <CustomizeBanner
            theme={theme}
            locale={locale}
            copy={copy}
            saving={saving}
            saveStatus={saveStatus}
            hasUnsavedChanges={hasUnsavedChanges}
            panelOpen={panelOpen}
            onOpenPanel={() => setPanelOpen(true)}
            onReset={onResetLayout}
            onFit={onFitLayout}
            onProfileApply={onProfileApply}
            onCancel={onCancelEdit}
            onSave={onSaveLayout}
          />
        ) : null}

        {onboarding}

        <div ref={gridRef} className="w-full min-w-0">
          {bodyStatus}
          {!bodyStatus && !visibleWidgets.length && <p className="de-no-widgets">{NO_WIDGETS_TEXT[locale]}</p>}
          {!bodyStatus && gridWidth > 1 ? (
            <ResponsiveGridLayout
              key={breakpoint}
              className={editing ? 'dashboard-grid dashboard-grid-editing' : 'dashboard-grid'}
              width={gridWidth}
              layouts={responsiveLayouts}
              breakpoints={GRID_BREAKPOINTS}
              cols={GRID_COLUMNS_BY_BREAKPOINT}
              rowHeight={rowHeight}
              margin={[gridGap(rowHeight), gridGap(rowHeight)]}
              containerPadding={[0, 0]}
              onDragStart={closeMenu}
              dragConfig={{
                enabled: canEditGrid,
                handle: '.dashboard-v2-drag-handle',
                cancel: 'button:not(.dashboard-v2-drag-handle),input,select,textarea',
              }}
              compactor={compactByGrid ? verticalCompactor : noCompactor}
              resizeConfig={{ enabled: canEditGrid, handles: ['s'] }}
              onDragStop={layoutEditing.applyLayout}
              onResizeStop={layoutEditing.applyLayout}
            >
              {/* The slot stays a plain element: the grid clones it to add position, ref and resize handle. */}
              {orderedWidgets.map(widget => (
                <div
                  key={widget.key}
                  data-widget-key={widget.key}
                  className={slotClassName(editing, menu.openKey === widget.key)}
                >
                  {editing ? (
                    <WidgetSettings
                      widget={widget}
                      width={widgetWidth(widget, preferenceByKey)}
                      theme={theme}
                      locale={locale}
                      copy={copy}
                      canDrag={canEditGrid}
                      saving={saving}
                      menuOpen={menu.openKey === widget.key}
                      onToggleMenu={() => menu.toggle(widget.key)}
                      editing={layoutEditing}
                    />
                  ) : null}
                  <div
                    className="dashboard-widget-content h-full min-h-0"
                    inert={editing || undefined}
                    onClickCapture={editing ? swallowClick : undefined}
                  >
                    <WidgetBoundary message={copy.errorTitle} resetKey={dashboardData}>
                      <WidgetViewport>
                        {(width, height) => (
                          <DashboardWidgetContent
                            widgetKey={widget.key}
                            context={widgetContext}
                            width={width}
                            height={height}
                          />
                        )}
                      </WidgetViewport>
                    </WidgetBoundary>
                  </div>
                </div>
              ))}
            </ResponsiveGridLayout>
          ) : null}
        </div>

        {!bodyStatus && editing && panelOpen ? (
          <CustomizePanel
            widgets={toPanelWidgets(dashboardWidgets)}
            lockedTitles={ROLE_SCOPED_WIDGETS.filter(key => !eligibleByKey.has(key)).map(key =>
              getT(locale)(`dashboardEnterprise.widgets.${key}.title`),
            )}
            userRole={role}
            locale={locale}
            disabled={saving}
            onToggle={layoutEditing.setVisible}
            onWidth={layoutEditing.setWidth}
            onClose={() => setPanelOpen(false)}
          />
        ) : null}
        {quickTaskOpen && productId ? (
          <QuickTaskDialog productId={productId} locale={locale} onClose={() => setQuickTaskOpen(false)} />
        ) : null}
      </div>
    </div>
  );
}

const NO_WIDGETS_TEXT = {
  tr: 'Bu kapsam için gösterilecek widget yok. Özelleştir ile erişebildiğiniz widget’ları ekleyebilirsiniz.',
  en: 'No widgets are visible in this scope. Use Customize to add available widgets.',
};

function slotClassName(editing: boolean, menuOpen: boolean) {
  return [
    'dashboard-widget-slot group relative h-full min-h-0 rounded-lg',
    editing && 'dashboard-widget-slot-editing outline outline-1 outline-dashed outline-blue-400/60 outline-offset-2',
    menuOpen && 'dashboard-widget-slot-menu-open',
  ]
    .filter(Boolean)
    .join(' ');
}

/** While customizing, widgets are only previews: their buttons and links must not act. */
function swallowClick(event: React.MouseEvent) {
  event.preventDefault();
  event.stopPropagation();
}

function widgetWidth(widget: DashboardWidgetDefinition, preferenceByKey: DashboardWidgets['preferenceByKey']) {
  return preferenceByKey.get(widget.key)?.w ?? getDefaultWidgetGrid(widget).w;
}

/** Rows of the customize panel: visible widgets first, each group in dashboard order. */
function toPanelWidgets({ eligibleWidgets, preferenceByKey, visibleWidgets }: DashboardWidgets): PanelWidget[] {
  const visibleKeys = new Set(visibleWidgets.map(widget => widget.key));
  const positionOf = (widget: DashboardWidgetDefinition) =>
    preferenceByKey.get(widget.key)?.position ?? widget.sortOrder;
  return eligibleWidgets
    .map(widget => ({ widget, visible: visibleKeys.has(widget.key) }))
    .sort(
      (left, right) =>
        Number(right.visible) - Number(left.visible) || positionOf(left.widget) - positionOf(right.widget),
    )
    .map(({ widget, visible }) => ({
      key: widget.key,
      title: widget.title,
      description: widget.description,
      visible,
      width: widgetWidth(widget, preferenceByKey),
    }));
}
