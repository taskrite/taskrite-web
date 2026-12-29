import type { ProductAuditLogQuery } from '../types';
import { labelAction, labelEntity, labelSeverity, type AuditLogCopy } from './auditLogCopy';

export const PRODUCT_ACTIONS = [
  'ProductCreated',
  'ProductUpdated',
  'ProductDeleted',
  'ProductMemberInvited',
  'ProductInvitationAccepted',
  'ProductInvitationDeclined',
  'ProductInvitationCancelled',
  'ProductMemberAdded',
  'ProductMemberRemoved',
  'ProductMemberRoleChanged',
  'GitLabConnectionCreated',
  'GitLabConnectionUpdated',
  'GitLabConnectionRemoved',
  'GitLabTokenReplaced',
];

export const PRODUCT_ENTITY_TYPES = [
  'Product',
  'ProductMember',
  'ProductInvitation',
  'GitLabConnection',
  'ProductPermission',
];

export const DEPARTMENT_ACTIONS = [
  'DepartmentCreated',
  'DepartmentUpdated',
  'DepartmentNameChanged',
  'DepartmentDescriptionChanged',
  'DepartmentDeleted',
  'DepartmentMemberAdded',
  'DepartmentMembersBulkAdded',
  'DepartmentMemberRemoved',
  'DepartmentMemberMoved',
  'DepartmentManagerAssigned',
  'DepartmentManagerChanged',
  'DepartmentManagerRemoved',
  'DepartmentRequestRoutingChanged',
  'DepartmentDefaultDestinationChanged',
  'DepartmentEscalationChanged',
  'DepartmentSlaProfileChanged',
  'DepartmentPermissionChanged',
  'DepartmentAdminAssigned',
  'DepartmentAdminRemoved',
  'SensitiveDepartmentSettingChanged',
];

export const DEPARTMENT_ENTITY_TYPES = [
  'Department',
  'DepartmentMember',
  'DepartmentManager',
  'DepartmentServiceFlow',
  'DepartmentPermission',
];

export const SEVERITIES = ['Info', 'Warning', 'Critical'];

export type AuditFilters = {
  search: string;
  action: string;
  entityType: string;
  severity: string;
  isSuccess: string;
  dateFrom: string;
  dateTo: string;
  sortDirection: 'desc' | 'asc';
};

export type ActiveAuditFilter = { key: Exclude<keyof AuditFilters, 'sortDirection'>; label: string };

export const EMPTY_AUDIT_FILTERS: AuditFilters = {
  search: '',
  action: '',
  entityType: '',
  severity: '',
  isSuccess: '',
  dateFrom: '',
  dateTo: '',
  sortDirection: 'desc',
};

/** The search text is passed separately because requests use its debounced value. */
export function buildAuditQuery(
  filters: AuditFilters,
  search: string,
  page: number,
  pageSize: number,
): ProductAuditLogQuery {
  return {
    page,
    pageSize,
    search: search || undefined,
    action: filters.action || undefined,
    entityType: filters.entityType || undefined,
    severity: filters.severity || undefined,
    isSuccess: filters.isSuccess === '' ? undefined : filters.isSuccess === 'true',
    dateFrom: filters.dateFrom || undefined,
    dateTo: filters.dateTo || undefined,
    sortDirection: filters.sortDirection,
  };
}

export function getActiveAuditFilters(filters: AuditFilters, copy: AuditLogCopy): ActiveAuditFilter[] {
  const labels = {
    search: `${copy.searchAuditEvents}: ${filters.search}`,
    action: labelAction(filters.action, copy),
    entityType: labelEntity(filters.entityType, copy),
    severity: labelSeverity(filters.severity, copy),
    isSuccess: filters.isSuccess === 'true' ? copy.success : copy.failed,
    dateFrom: `${copy.from}: ${filters.dateFrom}`,
    dateTo: `${copy.to}: ${filters.dateTo}`,
  };
  return (Object.keys(labels) as Array<keyof typeof labels>)
    .filter(key => Boolean(filters[key]))
    .map(key => ({ key, label: labels[key] }));
}
