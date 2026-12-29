// Mirrors SupportTicketWritePolicy.Status on the API; keep the two lists in step.
export const SUPPORT_TICKET_STATUSES = ['open', 'in-progress', 'reopened', 'resolved', 'completed', 'closed'] as const;
export type SupportTicketStatus = (typeof SUPPORT_TICKET_STATUSES)[number];
/** Statuses that end the work; the status menu is locked in these. */
export const SUPPORT_TICKET_DONE_STATUSES: readonly SupportTicketStatus[] = ['resolved', 'completed', 'closed'];

export interface SupportTicket {
  replyReceiptsEnabled?: boolean;
  id: number;
  title: string;
  description: string;
  status: SupportTicketStatus;
  priority: 'low' | 'medium' | 'high' | 'critical';
  fromDepartmentId?: number | null;
  toDepartmentId?: number | null;
  fromDepartment: string;
  toDepartment: string;
  createdBy: {
    id: number;
    name: string;
    department: string;
    avatarUrl?: string | null;
    profileImageUrl?: string | null;
  };
  assignedTo?: {
    id: number;
    name: string;
    avatarUrl?: string | null;
    profileImageUrl?: string | null;
  };
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
  responses: TicketResponse[];
  attachments: Attachment[];
  responseCount?: number;
  attachmentCount?: number;
  linkedTasks?: LinkedTask[];
  sla?: TicketSla;
  productId?: number | string | null;
}

export interface TicketResponse {
  id: number;
  author: {
    id: number;
    name: string;
    department: string;
    avatarUrl?: string | null;
    profileImageUrl?: string | null;
  };
  content: string;
  createdAt: string;
  attachments: Attachment[];
  isAutomated?: boolean;
  origin: 'human' | 'automation' | 'system' | 'legacy';
}

export interface Attachment {
  id: number | string;
  name: string;
  url: string;
  size: string;
}

export interface LinkedTask {
  status?: string | null;
  id: number;
  title: string;
  priority?: string;
  assignee?: string;
  productColumnId?: number | null;
  createdAt?: string;
}

export interface TicketSla {
  contractVersion?: number;
  isVerifiable?: boolean;
  unverifiableReason?: string | null;
  firstResponseOutcome?: 'pending' | 'met' | 'breached' | 'unknown';
  resolutionOutcome?: 'pending' | 'met' | 'breached' | 'unknown';
  isActiveRisk?: boolean;
  isHistoricalBreach?: boolean;
  evaluatedAt?: string;
  firstResponseAt?: string | null;
  firstResponseRemainingMinutes?: number | null;
  firstResponseOverdueMinutes?: number | null;
  resolutionRemainingMinutes?: number | null;
  resolutionOverdueMinutes?: number | null;
  status: 'on-track' | 'at-risk' | 'breached' | 'met' | string;
  riskLevel: 'none' | 'low' | 'medium' | 'high' | 'critical' | string;
  firstResponseBreached: boolean;
  resolutionBreached: boolean;
  hasFirstResponse: boolean;
  firstResponseDueAt: string;
  resolutionDueAt: string;
  firstResponseTargetMinutes: number;
  resolutionTargetMinutes: number;
  remainingMinutes: number;
  elapsedMinutes: number;
  progressPercent: number;
  reason: string;
}

export interface CdnFile {
  id: number;
  originalName: string;
  mimeType: string;
  fileSize: number;
  uploadDate: string;
  uploaderName: string;
  uploadedBy: number;
  module: string;
  entityId: number | null;
  url: string;
}

export interface Department {
  id: number;
  name: string;
  description?: string;
}

export interface DepartmentUser {
  id: number;
  userId: number;
  name: string;
  email?: string;
  role?: string;
  avatarUrl?: string | null;
  profileImageUrl?: string | null;
}

export interface TicketHistoryEntry {
  id: number;
  actionType: string;
  fieldChanged?: string;
  oldValue?: string;
  newValue?: string;
  actorUserId?: number;
  actorName: string;
  actorDepartment?: string;
  notes?: string;
  createdAt: string;
}

export type TicketScope =
  | 'open-tickets'
  | 'resolved-today'
  | 'all-tickets'
  | 'assigned-to-me'
  | 'my-tickets'
  | 'department-tickets'
  | 'awaiting-my-response'
  | 'unassigned'
  | 'sla-at-risk';

export type TicketSortKey = 'recently-updated' | 'oldest-waiting' | 'highest-priority' | 'sla-risk' | 'newest-created';

export interface SupportQueueSummary {
  unverifiableSla?: number;
  totalCount: number;
  open: number;
  awaitingResponse: number;
  slaAtRisk: number;
  resolvedToday: number;
  assignedToMe: number;
  unassigned: number;
  evaluatedAt: string;
  timeZone: string;
}

export type SlaTone = 'neutral' | 'info' | 'warning' | 'danger' | 'success';
export type TicketDetailTab = 'details' | 'responses' | 'attachments' | 'history';
/** Translated label and colours per ticket status / priority, keyed by the server value. */
export type StatusInfoMap = Record<string, { label: string; color: string; bg: string }>;
export type PriorityInfoMap = Record<string, { label: string; color: string; icon: string }>;
