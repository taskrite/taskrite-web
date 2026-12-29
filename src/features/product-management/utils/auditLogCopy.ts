import { isTurkishLocale, normalizeLocale, translate, translateFor } from '@/i18n';

export function buildAuditLogCopy(locale: string, departmentScope: boolean) {
  const tr = isTurkish(locale);
  return {
    locale,
    departmentScope,
    searchAuditEvents: translateFor(tr, 'ui.productAuditLogTab.searchAuditEvents'),
    action: translateFor(tr, 'ui.productAuditLogTab.action'),
    entity: translateFor(tr, 'ui.productAuditLogTab.entity'),
    severity: translateFor(tr, 'ui.productAuditLogTab.severity'),
    result: translateFor(tr, 'ui.productAuditLogTab.result'),
    sort: translateFor(tr, 'ui.productAuditLogTab.sort'),
    allActions: translateFor(tr, 'ui.productAuditLogTab.allActions'),
    allEntities: translateFor(tr, 'ui.productAuditLogTab.allEntities'),
    allSeverity: translateFor(tr, 'ui.productAuditLogTab.allSeverities'),
    allResults: translateFor(tr, 'ui.productAuditLogTab.allResults'),
    success: translateFor(tr, 'ui.productAuditLogTab.success'),
    failed: translateFor(tr, 'ui.productAuditLogTab.failed'),
    from: translateFor(tr, 'ui.productAuditLogTab.startDate'),
    to: translateFor(tr, 'ui.productAuditLogTab.endDate'),
    dateHint: translateFor(tr, 'ui.productAuditLogTab.useDdMmYyyy'),
    newest: translateFor(tr, 'ui.productAuditLogTab.newestFirst'),
    oldest: translateFor(tr, 'ui.productAuditLogTab.oldestFirst'),
    refresh: translateFor(tr, 'ui.productAuditLogTab.refresh'),
    clearFilters: translateFor(tr, 'ui.productAuditLogTab.clearFilters'),
    totalEvents: translateFor(tr, 'ui.productAuditLogTab.totalEvents'),
    criticalEvents: translateFor(tr, 'ui.productAuditLogTab.criticalEvents'),
    failedEvents: translateFor(tr, 'ui.productAuditLogTab.failed'),
    uniqueActors: translateFor(tr, 'ui.productAuditLogTab.actors'),
    changesThisWeek: translateFor(tr, 'ui.productAuditLogTab.last7Days'),
    lastActivity: translateFor(tr, 'ui.productAuditLogTab.lastActivity'),
    department: translateFor(tr, 'ui.productAuditLogTab.department'),
    scopeSummary: translateFor(tr, 'ui.productAuditLogTab.memberDepartmentSettingChanges'),
    none: translateFor(tr, 'ui.productAuditLogTab.none'),
    permissionDenied: translateFor(tr, 'ui.productAuditLogTab.doNotHavePermission'),
    loadError: translateFor(tr, 'ui.productAuditLogTab.auditLogsCouldNot'),
    detailError: translateFor(tr, 'ui.productAuditLogTab.auditDetailCouldNot'),
    retry: translateFor(tr, 'ui.productAuditLogTab.retry'),
    previous: translateFor(tr, 'ui.productAuditLogTab.previous'),
    next: translateFor(tr, 'ui.productAuditLogTab.next'),
    pageSize: translateFor(tr, 'ui.productAuditLogTab.pageSize'),
    emptyTitle: departmentScope
      ? translateFor(tr, 'ui.productAuditLogTab.noAuditRecordsDepartment')
      : translateFor(tr, 'ui.productAuditLogTab.noAuditRecordsProduct'),
    emptyDescription: translateFor(tr, 'ui.productAuditLogTab.memberManagerDepartmentSetting'),
    filteredEmptyTitle: translateFor(tr, 'ui.productAuditLogTab.noRecordsMatchSelected'),
    filteredEmptyDescription: translateFor(tr, 'ui.productAuditLogTab.clearFiltersViewBroader'),
    auditDetail: translateFor(tr, 'ui.productAuditLogTab.auditDetail'),
    loadingDetail: translateFor(tr, 'ui.productAuditLogTab.loadingDetail'),
    close: translateFor(tr, 'ui.productAuditLogTab.close'),
    eventSummary: translateFor(tr, 'ui.productAuditLogTab.eventSummary'),
    auditId: translateFor(tr, 'ui.productAuditLogTab.auditId'),
    actor: translateFor(tr, 'ui.productAuditLogTab.actor'),
    target: translateFor(tr, 'ui.productAuditLogTab.target'),
    created: translateFor(tr, 'ui.productAuditLogTab.created'),
    changes: translateFor(tr, 'ui.productAuditLogTab.changes'),
    entityContext: translateFor(tr, 'ui.productAuditLogTab.entityContext'),
    requestContext: translateFor(tr, 'ui.productAuditLogTab.requestContext'),
    rawData: translateFor(tr, 'ui.productAuditLogTab.viewRawData'),
    noFieldChanges: translateFor(tr, 'ui.productAuditLogTab.noFieldLevelChanges'),
    added: translateFor(tr, 'ui.productAuditLogTab.added'),
    removed: translateFor(tr, 'ui.productAuditLogTab.removed'),
    before: translateFor(tr, 'ui.productAuditLogTab.before'),
    after: translateFor(tr, 'ui.productAuditLogTab.after'),
    ipAddress: translateFor(tr, 'ui.productAuditLogTab.ipAddress'),
    browser: translateFor(tr, 'ui.productAuditLogTab.browser'),
    device: translateFor(tr, 'ui.productAuditLogTab.device'),
    userAgent: translateFor(tr, 'ui.productAuditLogTab.userAgent'),
    requestId: translateFor(tr, 'ui.productAuditLogTab.requestId'),
    correlationId: translateFor(tr, 'ui.productAuditLogTab.correlationId'),
    correlationShort: translateFor(tr, 'ui.productAuditLogTab.corr'),
    source: translateFor(tr, 'ui.productAuditLogTab.source'),
    range: (start: number, end: number, total: number) =>
      tr ? `${start}–${end} / ${total} eşleşen olay` : `${start}–${end} of ${total} matching events`,
    fieldChanged: (count: number) =>
      tr ? `${count} alan değişti` : `${count} ${count === 1 ? 'field' : 'fields'} changed`,
  };
}

export type AuditLogCopy = ReturnType<typeof buildAuditLogCopy>;

const TEXT = 'ui.productAuditLogTab.';

const isTurkish = (locale: string) => isTurkishLocale(normalizeLocale(locale));

/** "DepartmentSlaProfileChanged" -> "Department Sla Profile Changed"; for codes without a translated label. */
const splitCamelCase = (value: string) => value.replace(/([a-z])([A-Z])/g, '$1 $2');

const ACTION_LABELS: Record<string, string> = {
  DepartmentCreated: 'departmentCreated',
  DepartmentUpdated: 'departmentUpdated',
  DepartmentNameChanged: 'departmentNameChanged',
  DepartmentDescriptionChanged: 'descriptionChanged',
  DepartmentDeleted: 'departmentDeleted',
  DepartmentMemberAdded: 'memberAdded',
  DepartmentMembersBulkAdded: 'membersAdded',
  DepartmentMemberRemoved: 'memberRemoved',
  DepartmentMemberMoved: 'memberMoved',
};

const ENTITY_LABELS: Record<string, string> = {
  Department: 'department',
  DepartmentMember: 'member',
  DepartmentManager: 'manager',
  DepartmentServiceFlow: 'workflow',
  DepartmentPermission: 'permission',
  ProductMember: 'productMember',
  ProductInvitation: 'invitation',
};

const FIELD_LABELS: Record<string, string> = {
  name: 'name',
  description: 'description',
  membership: 'membership',
  role: 'role',
};

export function auditText(copy: AuditLogCopy, key: string) {
  return translateFor(isTurkish(copy.locale), TEXT + key);
}

export function labelAction(action: string, copy: AuditLogCopy) {
  const key = ACTION_LABELS[action];
  return key ? auditText(copy, key) : splitCamelCase(action);
}

export function labelEntity(entity: string, copy: AuditLogCopy) {
  if (entity === 'GitLabConnection') return 'GitLab';
  const key = ENTITY_LABELS[entity];
  return key ? auditText(copy, key) : splitCamelCase(entity);
}

export function labelSeverity(severity: string, copy: AuditLogCopy) {
  if (!isTurkish(copy.locale)) return severity || 'Info';
  if (severity === 'Critical') return 'Kritik';
  if (severity === 'Warning') return 'Uyarı';
  return 'Bilgi';
}

export function labelField(field: string, copy: AuditLogCopy) {
  if (field === 'departmentName') return copy.department;
  if (field === 'targetDisplayName') return copy.target;
  if (field === 'userId') return auditText(copy, 'userId');
  const key = FIELD_LABELS[field];
  return key ? translate(copy.locale, TEXT + key) : splitCamelCase(field);
}

/** Verb for an action that has no sentence of its own. */
export function genericActionVerb(action: string, copy: AuditLogCopy) {
  return isTurkish(copy.locale) ? 'işlem yaptı' : labelAction(action, copy).toLowerCase();
}
