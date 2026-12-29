export type AttentionTone = 'danger' | 'warning' | 'info';

export type AttentionItem = {
  id: string;
  title: string;
  meta: string;
  reason: string;
  type: 'task' | 'ticket';
  tone: AttentionTone;
  score: number;
  onClick: () => void;
};

/** Open task row on the dashboard. Older API builds still send the legacy assignee id spellings. */
export interface DashboardOpenTask {
  id: string;
  title: string;
  priority: string;
  assignee: string;
  dueDate: string;
  column?: string;
  Assignee?: string;
  assigneeId?: number | string;
  AssigneeId?: number | string;
  assigneeUserId?: number | string;
  AssigneeUserId?: number | string;
}

/** Support ticket row on the dashboard. Older API builds still send the legacy assignee/created spellings. */
export interface DashboardSupportTicket {
  id: string;
  title: string;
  status: string;
  priority: string;
  customerName: string;
  createdDate: string;
  slaStatus: string;
  createdAt?: string;
  created_At?: string;
  assignedTo?: string | null;
  assigned_To?: string | null;
  assignedToName?: string | null;
  assignedUserName?: string | null;
}

export interface DashboardData {
  personalWork?: {
    open: number;
    overdue: number;
    dueToday: number;
    upcoming: number;
    highPriority: number;
    completedInPeriod: number;
  } | null;
  myTasks?: Array<{
    id: string;
    title: string;
    priority: string;
    status: string;
    column: string;
    dueDate?: string | null;
  }>;
  activeSprints?: Array<{
    id: number;
    name: string;
    startDate?: string | null;
    endDate?: string | null;
    remainingDays?: number | null;
    totalTasks: number;
    completedTasks: number;
  }>;
  sprintDataAvailable?: boolean;
  capabilities?: string[];
  rangeStart?: string;
  rangeEnd?: string;
  dataTimeZone?: string;
  departmentBreakdown?: Array<{ departmentId: number; name: string; openRequests: number }>;
  totalTasks: number;
  completedTasks: number;
  totalHours: number;
  teamMembers: number;
  openSupportTickets: number;
  weeklyTotalTasks: number;
  weeklyCompletedTasks: number;
  weeklyInProgressTasks: number;
  weeklyPendingTasks: number;
  totalTodos: number;
  completedTodos: number;
  openIssues: number;
  completionRate: number;
  taskStatusData: Array<{ name: string; value: number; color: string }>;
  myWorkStatusData?: Array<{ name: string; value: number; color: string }>;
  myOpenTaskCount?: number;
  awaitingActionCount?: number;
  weeklyProgressData: Array<{ day: string; date?: string; completed: number; created: number; openTasks?: number }>;
  teamPerformanceData: Array<{ name: string; tasks: number; completed: number; hours: number | null }>;
  recentActivities: Array<{
    id: number | string;
    type: string;
    title: string;
    user: string;
    time?: string;
    icon?: string;
    occurredAt?: string;
    sourceId?: string;
    isSelf?: boolean;
    action?: string;
    field?: string | null;
    value?: string | null;
  }>;
  /** Whose actions recentActivities holds: the user's own, their department's, or the whole product's. */
  activityScope?: 'self' | 'department' | 'product';
  /** Completed tasks and resolved tickets per week; only sent to department managers and product leads. */
  teamWeekly?: DashboardTeamWeekly | null;
  averageFirstResponseMinutes?: number | null;
  firstResponseObservationCount?: number;
  openTasks: DashboardOpenTask[];
  supportTickets: DashboardSupportTicket[];
  attentionItems?: Array<{
    id: string;
    sourceId: string;
    type: 'task' | 'ticket';
    title: string;
    reason: string;
    tone: AttentionTone;
    meta: string;
    score: number;
  }>;
  attentionSummary?: {
    overdueTasks: number;
    dueTodayTasks: number;
    highPriorityTasks: number;
    unassignedTickets: number;
  };
  criticalTickets: number;
  averageResponseTime: number;
  taskCompletionRate: number;
  ticketResolutionRate: number;
  slaComplianceRate: number;
  slaObservationCount?: number;
  avgTaskCompletionTimeMinutes: number;
}

export interface DashboardTeamWeekly {
  weeks: Array<{ weekStart: string; completedTasks: number; resolvedTickets: number }>;
  members: Array<{ name: string; completedTasks: number; resolvedTickets: number }>;
  averageResolutionMinutes?: number | null;
}

export type DashboardPeriod = 'week' | 'lastweek';

export type DepartmentCode =
  | 'IT'
  | 'SOFTWARE'
  | 'OPERATIONS'
  | 'SALES'
  | 'MARKETING'
  | 'HR'
  | 'FINANCE'
  | 'SUPPORT'
  | 'PRODUCT'
  | 'BUSINESS_ANALYSIS'
  | 'ADMINISTRATION'
  | 'GENERAL'
  | string;

export interface DashboardDepartment {
  id: number | null;
  productId?: number;
  name: string;
  code: DepartmentCode;
  categoryCode?: string;
  categoryName?: string;
  dashboardTemplateKey?: string;
  description?: string;
  isActive?: boolean;
  isPrimary?: boolean;
  userCount?: number;
}

export interface DashboardContext {
  authorizationConfirmed?: boolean;
  position?: string;
  isProductManager?: boolean;
  defaultLayout?: DashboardLayout;
  activeDepartment: DashboardDepartment;
  departments?: DashboardDepartment[];
  permissions: string[];
  canCustomize: boolean;
  eligibleWidgets?: DashboardEligibleWidget[];
  layout?: DashboardLayout;
}

export interface DashboardEligibleWidget {
  key: string;
  title?: string;
  category?: string;
  area?: string;
  defaultSize?: string;
  sortOrder?: number;
  requiredCapabilities?: string[];
  isRecommended?: boolean;
}

export interface DashboardWidgetPreference {
  widgetKey: string;
  isVisible: boolean;
  position: number;
  x?: number;
  y?: number;
  w?: number;
  h?: number;
}

export interface DashboardLayoutWidget {
  key: string;
  visible: boolean;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface DashboardLayout {
  isInherited?: boolean;
  rowHeight?: 48 | 64;
  version: number;
  widgets: DashboardLayoutWidget[];
}

export interface DashboardWidgetDefinition {
  minimumSize?: { w: number; h: number };
  maximumSize?: { w: number; h: number };
  preferredLayout?: { x: number; y: number; w: number; h: number };
  requiredDataCapabilities?: string[];
  positionRecommendations?: string[];
  emptyStateBehavior?: 'compact';
  key: string;
  title: string;
  description: string;
  area: 'summary' | 'main' | 'sidebar' | 'insights' | 'reports';
  category: 'productivity' | 'tasks' | 'calendar' | 'team' | 'development' | 'operations' | 'support' | 'analytics';
  supportedSizes: Array<'small' | 'medium' | 'large'>;
  defaultSize: 'small' | 'medium' | 'large';
  supportedDepartments: DepartmentCode[];
  requiredPermissions?: string[];
  defaultVisible: boolean;
  sortOrder: number;
}
