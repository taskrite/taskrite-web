export interface Product {
  accountId?: number | null;
  accountName?: string;
  id: number;
  name: string;
  manager: string;
  managerAvatarUrl?: string | null;
  managerUserId: number;
  status: 'active' | 'inactive';
  teamSize: number;
  createdAt: string;
  description: string;
  productImageUrl?: string | null;
}

export interface TeamMember {
  id: number;
  userId: number;
  productId: number;
  name: string;
  email: string;
  role: string;
  joinDate: string;
  avatarUrl?: string | null;
  profileImageUrl?: string | null;
}

export interface TeamInvitation {
  deliveryStatus?: string;
  id: number;
  productId: number;
  invitedUserId?: number;
  invitedUserEmail: string;
  invitedUserName: string;
  invitedByUserId: number;
  invitedBy: string;
  status: 0 | 1 | 2;
  roleName: string;
  invitedDate: string;
  responseDate?: string;
  productName?: string;
}

export interface GitLabIntegrationConfig {
  id?: number;
  productId: number;
  provider?: string;
  baseUrl: string;
  projectName?: string | null;
  projectId: string;
  defaultBranch?: string | null;
  isActive: boolean;
  hasToken?: boolean;
}

export type GitLabFormState = {
  id?: number | null;
  baseUrl: string;
  projectName: string;
  projectId: string;
  personalAccessToken: string;
  defaultBranch: string;
  isActive: boolean;
};

export interface GitLabEffectivePermission {
  permission: string;
  allowed: boolean;
  source: string;
  state: string;
}

export type PermissionTabId = 'task-management' | 'gitlab';

/** Product-scoped rights of one member, as edited in the permission dialog. */
export interface ProductMemberPermissions {
  canDeleteTasks: boolean;
  canManageSprints: boolean;
  canEditOtherTasks: boolean;
  canAccessDeliveryControl: boolean;
  canAssignSupportTickets: boolean;
}

export interface ProductFormState {
  name: string;
  manager: string;
  manager_user_id: number;
  description: string;
  status: 'active' | 'inactive';
  productImageUrl: string;
}

/** HTTP status of a failed request; undefined when the request never got a response. */
export interface RequestFailure {
  status?: number;
}

export interface ProductAuditLogListItem {
  id: number;
  action: string;
  entityType: string;
  departmentId?: number | null;
  entityId?: string | null;
  entityDisplayName?: string | null;
  actorUserId: number;
  actorDisplayName: string;
  actorAvatarUrl?: string | null;
  actorProfileImageUrl?: string | null;
  targetUserId?: number | null;
  targetDisplayName?: string | null;
  targetAvatarUrl?: string | null;
  targetProfileImageUrl?: string | null;
  description?: string | null;
  changedFieldCount: number;
  createdAt: string;
  severity: 'Info' | 'Warning' | 'Critical' | string;
  isSuccess: boolean;
  correlationId?: string | null;
}

export interface ProductAuditLogDetail extends ProductAuditLogListItem {
  changedFields: string[];
  oldValues?: Record<string, unknown> | null;
  newValues?: Record<string, unknown> | null;
  metadata?: Record<string, unknown> | null;
  ipAddress?: string | null;
  userAgent?: string | null;
  correlationId?: string | null;
  requestId?: string | null;
  source?: string | null;
  failureReason?: string | null;
}

export interface ProductAuditSummary {
  totalEvents: number;
  criticalEvents: number;
  failedEvents: number;
  uniqueActors: number;
  changesThisWeek?: number;
  lastActivity?: string | null;
  lastEventAt?: string | null;
}

export interface ProductAuditLogResult {
  items: ProductAuditLogListItem[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
  summary: ProductAuditSummary;
}

export interface ProductAuditLogQuery extends Record<string, string | number | boolean | undefined> {
  page?: number;
  pageSize?: number;
  search?: string;
  action?: string;
  entityType?: string;
  actorUserId?: number;
  targetUserId?: number;
  severity?: string;
  isSuccess?: boolean;
  dateFrom?: string;
  dateTo?: string;
  sortDirection?: 'asc' | 'desc';
}
