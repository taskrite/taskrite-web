import { translateFor } from '@/i18n';

// Dashboard copy lives apart from the chart-heavy DepartmentDashboard module so the widgets that only
// need text (personal work, visual widgets, V2 shell) do not pull recharts into the landing page.
export type LocaleMode = 'tr' | 'en';

export type DashboardCopy = {
  greeting: string;
  subtitle: string;
  today: string;
  dateRange: string;
  currentPeriod: string;
  dashboardTitle: string;
  customize: string;
  hideWidget: string;
  close: string;
  save: string;
  restore: string;
  refresh: string;
  retry: string;
  noProduct: string;
  loading: string;
  errorTitle: string;
  allCaughtUp: string;
  noMeetings: string;
  noActivity: string;
  department: string;
  myOpenTasks: string;
  dueToday: string;
  overdue: string;
  awaitingAction: string;
  myWork: string;
  priorityWork: string;
  supportQueue: string;
  quickActions: string;
  recentActivity: string;
  departmentInsights: string;
  developmentFlow: string;
  teamCapacity: string;
  open: string;
  taskBoard: string;
  support: string;
  calendar: string;
  newTask: string;
  newTicket: string;
  manageDepartments: string;
  visibleWidgets: string;
  hiddenByPolicy: string;
  addWidget: string;
  cancel: string;
  unsavedChanges: string;
  removeWidget: string;
  resetWidgetSize: string;
  refreshWidget: string;
  searchWidgets: string;
  noWidgetsFound: string;
  noSearchResults: string;
  allWidgetsAdded: string;
  noDepartmentWidgets: string;
  capacityUnavailable: string;
  notEnoughData: string;
  customizeDashboard: string;
  customizeHint: string;
  saveChanges: string;
  saving: string;
  saved: string;
  saveFailed: string;
  addWidgetsDescription: string;
  size: string;
  moveEarlier: string;
  moveLater: string;
  added: string;
  add: string;
  openTaskBoard: string;
  openSupportQueue: string;
  openCalendar: string;
  openDepartments: string;
  personalSummaryHint: string;
  priorityWorkHint: string;
  visibleRequestsHint: string;
  activityHint: string;
  deliveryRhythm: string;
  deliveryRhythmHint: string;
  created: string;
  completed: string;
  workload: string;
};

function formatDashboardDate(locale: LocaleMode) {
  return new Intl.DateTimeFormat(locale === 'tr' ? 'tr-TR' : 'en-US', {
    weekday: 'short',
    month: 'short',
    day: '2-digit',
  }).format(new Date());
}

export function buildDashboardCopy(locale: LocaleMode, userName?: string | null): DashboardCopy {
  const isTr = locale === 'tr';
  const resolvedUser =
    String(userName || '')
      .trim()
      .split(/\s+/)[0] || '';

  return {
    greeting: isTr
      ? `Tekrar hoş geldin${resolvedUser ? `, ${resolvedUser}` : ''}. Çalışma alanındaki gelişmeler burada.`
      : `Welcome back${resolvedUser ? `, ${resolvedUser}` : ''}. Here's what's happening in your workspace.`,
    subtitle: translateFor(isTr, 'ui.dashboardCopy.personalizedCommandCenterWork'),
    today: formatDashboardDate(locale),
    dateRange: translateFor(isTr, 'ui.dashboardCopy.dateRange'),
    currentPeriod: translateFor(isTr, 'ui.dashboardCopy.currentPeriod'),
    dashboardTitle: 'Dashboard',
    customize: translateFor(isTr, 'ui.dashboardCopy.customize'),
    hideWidget: translateFor(isTr, 'ui.dashboardCopy.hideWidget'),
    close: translateFor(isTr, 'ui.dashboardCopy.close'),
    save: translateFor(isTr, 'ui.dashboardCopy.save'),
    restore: translateFor(isTr, 'ui.dashboardCopy.restoreDefault'),
    refresh: translateFor(isTr, 'ui.dashboardCopy.refresh'),
    retry: translateFor(isTr, 'ui.dashboardCopy.retry'),
    noProduct: translateFor(isTr, 'ui.dashboardCopy.selectWorkspaceSeeDashboard'),
    loading: translateFor(isTr, 'ui.dashboardCopy.preparingDashboard'),
    errorTitle: translateFor(isTr, 'ui.dashboardCopy.dashboardCouldNotLoaded'),
    allCaughtUp: translateFor(isTr, 'ui.dashboardCopy.allCaughtUp'),
    noMeetings: translateFor(isTr, 'ui.dashboardCopy.noUpcomingMeetings'),
    noActivity: translateFor(isTr, 'ui.dashboardCopy.noRecentActivity'),
    department: translateFor(isTr, 'ui.dashboardCopy.department'),
    myOpenTasks: translateFor(isTr, 'ui.dashboardCopy.myOpenTasks'),
    dueToday: translateFor(isTr, 'ui.dashboardCopy.dueToday'),
    overdue: translateFor(isTr, 'ui.dashboardCopy.overdue'),
    awaitingAction: translateFor(isTr, 'ui.dashboardCopy.awaitingAction'),
    myWork: translateFor(isTr, 'ui.dashboardCopy.myWork'),
    priorityWork: translateFor(isTr, 'ui.dashboardCopy.priorityWork'),
    supportQueue: translateFor(isTr, 'ui.dashboardCopy.supportQueue'),
    quickActions: translateFor(isTr, 'ui.dashboardCopy.quickActions'),
    recentActivity: translateFor(isTr, 'ui.dashboardCopy.recentActivity'),
    departmentInsights: translateFor(isTr, 'ui.dashboardCopy.departmentInsights'),
    developmentFlow: translateFor(isTr, 'ui.dashboardCopy.developmentFlow'),
    teamCapacity: translateFor(isTr, 'ui.dashboardCopy.teamCapacity'),
    open: translateFor(isTr, 'ui.dashboardCopy.open'),
    taskBoard: translateFor(isTr, 'ui.dashboardCopy.taskBoard'),
    support: translateFor(isTr, 'ui.dashboardCopy.support'),
    calendar: translateFor(isTr, 'ui.dashboardCopy.calendar'),
    newTask: translateFor(isTr, 'ui.dashboardCopy.newTask'),
    newTicket: translateFor(isTr, 'ui.dashboardCopy.newTicket'),
    manageDepartments: translateFor(isTr, 'ui.dashboardCopy.manageDepartments'),
    visibleWidgets: translateFor(isTr, 'ui.dashboardCopy.visibleWidgets'),
    hiddenByPolicy: translateFor(isTr, 'ui.dashboardCopy.widgetNotEligibleActive'),
    addWidget: translateFor(isTr, 'ui.dashboardCopy.addWidget'),
    cancel: translateFor(isTr, 'ui.dashboardCopy.cancel'),
    unsavedChanges: translateFor(isTr, 'ui.dashboardCopy.unsavedChanges'),
    removeWidget: translateFor(isTr, 'ui.dashboardCopy.removeDashboard'),
    resetWidgetSize: translateFor(isTr, 'ui.dashboardCopy.resetWidgetSize'),
    refreshWidget: translateFor(isTr, 'ui.dashboardCopy.refreshWidget'),
    searchWidgets: translateFor(isTr, 'ui.dashboardCopy.searchWidgets'),
    noWidgetsFound: translateFor(isTr, 'ui.dashboardCopy.noWidgetsFound'),
    noSearchResults: translateFor(isTr, 'ui.dashboardCopy.noWidgetsMatchSearch'),
    allWidgetsAdded: translateFor(isTr, 'ui.dashboardCopy.allAvailableWidgetsDepartment'),
    noDepartmentWidgets: translateFor(isTr, 'ui.dashboardCopy.noWidgetsAvailableDepartment'),
    capacityUnavailable: translateFor(isTr, 'ui.dashboardCopy.capacityDataNotAvailable'),
    notEnoughData: translateFor(isTr, 'ui.dashboardCopy.notEnoughData'),
    customizeDashboard: translateFor(isTr, 'ui.dashboardCopy.customizeDashboard'),
    customizeHint: translateFor(isTr, 'ui.dashboardCopy.dragWidgetsRearrangeWorkspace'),
    saveChanges: translateFor(isTr, 'ui.dashboardCopy.saveChanges'),
    saving: translateFor(isTr, 'ui.dashboardCopy.saving'),
    saved: translateFor(isTr, 'ui.dashboardCopy.saved'),
    saveFailed: translateFor(isTr, 'ui.dashboardCopy.saveFailed'),
    addWidgetsDescription: translateFor(isTr, 'ui.dashboardCopy.customizeWorkspaceUsefulInformation'),
    size: translateFor(isTr, 'ui.dashboardCopy.size'),
    moveEarlier: translateFor(isTr, 'ui.dashboardCopy.moveEarlier'),
    moveLater: translateFor(isTr, 'ui.dashboardCopy.moveLater'),
    added: translateFor(isTr, 'ui.dashboardCopy.added'),
    add: translateFor(isTr, 'ui.dashboardCopy.add'),
    openTaskBoard: translateFor(isTr, 'ui.dashboardCopy.openTaskBoard'),
    openSupportQueue: translateFor(isTr, 'ui.dashboardCopy.openSupportQueue'),
    openCalendar: translateFor(isTr, 'ui.dashboardCopy.openCalendar'),
    openDepartments: translateFor(isTr, 'ui.dashboardCopy.openDepartments'),
    personalSummaryHint: translateFor(isTr, 'ui.dashboardCopy.basedAssignedWorkData'),
    priorityWorkHint: translateFor(isTr, 'ui.dashboardCopy.priorityTasksSupportTickets'),
    visibleRequestsHint: translateFor(isTr, 'ui.dashboardCopy.openRequestsVisible'),
    activityHint: translateFor(isTr, 'ui.dashboardCopy.authorizedWorkspaceActivity'),
    deliveryRhythm: translateFor(isTr, 'ui.dashboardCopy.deliveryRhythm'),
    deliveryRhythmHint: translateFor(isTr, 'ui.dashboardCopy.createdCompletedOpenWork'),
    created: translateFor(isTr, 'ui.dashboardCopy.created'),
    completed: translateFor(isTr, 'ui.dashboardCopy.completed'),
    workload: translateFor(isTr, 'ui.dashboardCopy.workload'),
  };
}
