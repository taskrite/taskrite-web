import type { ReactNode } from 'react';
import type { DashboardDepartment } from '../types';
import type { DashboardRole } from '../utils/dashboardRole';
import { ActiveSprintWidget } from './ActiveSprintWidget';
import { CompactQuickActions } from './CompactQuickActions';
import { CompactRecentActivity } from './CompactRecentActivity';
import { CompactSupportQueue } from './CompactSupportQueue';
import { DepartmentInsights } from './DepartmentInsights';
import { DevelopmentFlowWidget } from './DevelopmentFlowWidget';
import { PersonalTaskWidget } from './PersonalTaskWidget';
import { RoleKpiStrip } from './RoleKpiStrip';
import { TaskDistribution } from './TaskDistribution';
import { TeamCapacityWidget } from './TeamCapacityWidget';
import { TeamWeeklyWidget } from './TeamWeeklyWidget';
import { TodayAgendaWidget } from './TodayAgendaWidget';
import { EmptyBlock } from './WidgetFrame';
import type { WidgetProps } from './widgetProps';
import { WorkActivity } from './WorkActivity';

/** What the widgets of one dashboard have in common; each widget takes only what it needs. */
export type WidgetContext = WidgetProps & {
  role: DashboardRole;
  department: DashboardDepartment;
  productId?: number;
  productName?: string;
  showTaskMetrics: boolean;
  showSupport: boolean;
  canOpenCalendar: boolean;
  /** Undefined when the user may not create one. */
  taskCreateHref?: string;
  ticketCreateHref?: string;
  onNewTask?: () => void;
  onOpenTasks: () => void;
  onOpenTask?: (taskId: string) => void;
  onOpenSupport: (ticketId?: string) => void;
};

type WidgetRenderer = (context: WidgetContext, size: { width: number; height: number }) => ReactNode;

const WIDGETS: Record<string, WidgetRenderer> = {
  'personal-summary': ({ theme, locale, copy, data, role, onOpenTasks, onOpenSupport }) =>
    data ? (
      <RoleKpiStrip
        userRole={role}
        data={data}
        locale={locale}
        onOpenTasks={onOpenTasks}
        onOpenSupport={() => onOpenSupport()}
      />
    ) : (
      <EmptyBlock theme={theme}>{copy.notEnoughData}</EmptyBlock>
    ),
  'my-work': ({ theme, locale, copy, data, productName, onOpenTask, onOpenTasks }, { height }) =>
    data?.personalWork ? (
      <PersonalTaskWidget
        theme={theme}
        locale={locale}
        copy={copy}
        data={data}
        height={height}
        productName={productName}
        onOpenTask={onOpenTask ?? onOpenTasks}
        onOpenTasks={onOpenTasks}
      />
    ) : (
      <TaskDistribution
        theme={theme}
        locale={locale}
        copy={copy}
        data={data}
        height={height}
        onOpenTask={onOpenTask}
        onOpenTasks={onOpenTasks}
      />
    ),
  'active-sprint': ({ theme, locale, data }) => <ActiveSprintWidget theme={theme} locale={locale} data={data} />,
  'today-agenda': ({ locale, data, productId, canOpenCalendar, onOpenTask }) => (
    <TodayAgendaWidget
      locale={locale}
      productId={productId}
      canOpenCalendar={canOpenCalendar}
      onOpenTask={onOpenTask}
      refreshKey={data}
    />
  ),
  'quick-actions': ({ copy, taskCreateHref, ticketCreateHref, canOpenCalendar, onNewTask }) => (
    <CompactQuickActions
      copy={copy}
      taskHref={taskCreateHref}
      ticketHref={ticketCreateHref}
      canOpenCalendar={canOpenCalendar}
      onNewTask={onNewTask}
    />
  ),
  'activity-feed': ({ theme, locale, copy, data, showTaskMetrics, showSupport }) => (
    <CompactRecentActivity
      showTaskMetrics={showTaskMetrics}
      showSupport={showSupport}
      theme={theme}
      locale={locale}
      copy={copy}
      data={data}
    />
  ),
  'team-capacity': ({ theme, locale, copy, data }, { width, height }) => (
    <TeamCapacityWidget
      theme={theme}
      locale={locale}
      copy={copy}
      data={data}
      compact={width < 300 || height < 185}
      expanded={height >= 280 || width >= 850}
    />
  ),
  'delivery-rhythm': ({ theme, locale, copy, data }) => (
    <WorkActivity theme={theme} locale={locale} copy={copy} data={data} />
  ),
  'department-insights': ({ locale, copy, data, department, showTaskMetrics }, { width, height }) => (
    <DepartmentInsights
      showTaskMetrics={showTaskMetrics}
      locale={locale}
      copy={copy}
      department={department}
      data={data}
      width={width}
      height={height}
    />
  ),
  'support-queue': ({ locale, copy, data, onOpenSupport }, { height }) => (
    <CompactSupportQueue locale={locale} copy={copy} data={data} height={height} onOpenSupport={onOpenSupport} />
  ),
  'team-weekly': ({ theme, locale, data }, { width }) => (
    <TeamWeeklyWidget data={data} theme={theme} locale={locale} width={width} />
  ),
  'development-flow': ({ theme, locale, copy, data }) => (
    <DevelopmentFlowWidget theme={theme} copy={copy} data={data} locale={locale} />
  ),
};

/** Draws one registered widget at its measured size. */
export function DashboardWidgetContent({
  widgetKey,
  context,
  width,
  height,
}: {
  widgetKey: string;
  context: WidgetContext;
  width: number;
  height: number;
}) {
  return WIDGETS[widgetKey]?.(context, { width, height }) ?? null;
}
