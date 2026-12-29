import { getDateLocale } from '@/lib/format/localeFormatting';
import type { ProductAuditLogDetail, ProductAuditLogListItem } from '../types';
import { auditText, genericActionVerb, labelAction, labelEntity, labelField, type AuditLogCopy } from './auditLogCopy';

type Theme = 'light' | 'dark';

export type AuditIconName =
  | 'activity'
  | 'plus'
  | 'edit'
  | 'trash'
  | 'userPlus'
  | 'userMinus'
  | 'userCog'
  | 'shield'
  | 'workflow'
  | 'info'
  | 'warning'
  | 'success'
  | 'failed'
  | 'search'
  | 'refresh'
  | 'x'
  | 'chevron'
  | 'copy'
  | 'code'
  | 'calendar';

/** Reads as a sentence: actor, verb, target, suffix, department. */
export type AuditEventModel = {
  title: string;
  verb: string;
  suffix: string;
  icon: AuditIconName;
  target?: string;
  department?: string;
};

export type AuditDiff = { field: string; before: string; after: string; type: 'added' | 'removed' | 'changed' };

/** Label, value and whether the value can be copied. */
export type AuditInfoRow = [label: string, value: string, canCopy?: boolean];

const MAX_DIFF_FIELDS = 8;
const MAX_METADATA_ROWS = 6;

type EventText = { title: string; verb: string; suffix?: string; icon: AuditIconName; namesTarget?: boolean };

/** Keys of `ui.productAuditLogTab`; the other actions get a sentence built from their code. */
const EVENT_TEXTS: Record<string, EventText> = {
  DepartmentCreated: { title: 'departmentCreated', verb: 'created2', suffix: 'department2', icon: 'plus' },
  DepartmentUpdated: { title: 'departmentUpdated', verb: 'updated', icon: 'edit' },
  DepartmentNameChanged: { title: 'departmentNameChanged', verb: 'changedName', icon: 'edit' },
  DepartmentDescriptionChanged: { title: 'descriptionChanged', verb: 'changedDescription', icon: 'edit' },
  DepartmentDeleted: { title: 'departmentDeleted', verb: 'deleted', icon: 'trash' },
  DepartmentMemberAdded: { title: 'memberAdded', verb: 'added2', suffix: 'to', icon: 'userPlus', namesTarget: true },
  DepartmentMembersBulkAdded: { title: 'membersAdded', verb: 'addedMembers', icon: 'userPlus' },
  DepartmentMemberRemoved: {
    title: 'memberRemoved',
    verb: 'removed2',
    suffix: 'from',
    icon: 'userMinus',
    namesTarget: true,
  },
  DepartmentMemberMoved: { title: 'memberMoved', verb: 'moved', icon: 'workflow', namesTarget: true },
  DepartmentManagerAssigned: { title: 'managerAssigned', verb: 'assignedManager', icon: 'userCog' },
  DepartmentManagerChanged: { title: 'managerChanged', verb: 'changedManager', icon: 'userCog' },
  DepartmentManagerRemoved: { title: 'managerRemoved', verb: 'removedManager', icon: 'userCog' },
  DepartmentPermissionChanged: { title: 'permissionChanged', verb: 'changedPermissions', icon: 'shield' },
  SensitiveDepartmentSettingChanged: {
    title: 'sensitiveSettingChanged',
    verb: 'changedSensitiveSetting',
    icon: 'shield',
  },
};

export function buildAuditEventModel(
  item: ProductAuditLogListItem,
  departmentName: string | undefined,
  copy: AuditLogCopy,
): AuditEventModel {
  const department = item.entityDisplayName || departmentName || '';
  const target = item.targetDisplayName || '';
  const text = EVENT_TEXTS[item.action];
  if (!text) {
    return {
      title: labelAction(item.action, copy),
      verb: genericActionVerb(item.action, copy),
      suffix: '',
      icon: iconForAction(item.action),
      target,
      department,
    };
  }
  return {
    title: auditText(copy, text.title),
    verb: auditText(copy, text.verb),
    suffix: text.suffix ? auditText(copy, text.suffix) : '',
    icon: text.icon,
    target: text.namesTarget ? target : undefined,
    department,
  };
}

/** First match wins: "ManagerRemoved" is a removal before it is about a manager. */
function iconForAction(action: string): AuditIconName {
  if (action.includes('Created') || action.includes('Added')) return 'plus';
  if (action.includes('Removed')) return 'userMinus';
  if (action.includes('Deleted') || action.includes('Archived')) return 'trash';
  if (action.includes('Permission') || action.includes('Sensitive')) return 'shield';
  if (action.includes('Routing') || action.includes('Flow') || action.includes('Sla')) return 'workflow';
  if (action.includes('Manager')) return 'userCog';
  if (action.includes('Updated') || action.includes('Changed')) return 'edit';
  return 'activity';
}

function diffType(before: string, after: string): AuditDiff['type'] {
  if (before && !after) return 'removed';
  if (!before && after) return 'added';
  return 'changed';
}

export function buildAuditDiffs(selected: ProductAuditLogDetail, copy: AuditLogCopy): AuditDiff[] {
  const oldValues = asRecord(selected.oldValues);
  const newValues = asRecord(selected.newValues);
  const fields = selected.changedFields?.length
    ? selected.changedFields
    : Array.from(new Set([...Object.keys(oldValues), ...Object.keys(newValues)]));

  if (fields.length === 0 && selected.action.includes('Member')) {
    const target =
      selected.targetDisplayName || valueToString(newValues.targetDisplayName || oldValues.targetDisplayName);
    if (!target) return [];
    return selected.action.includes('Removed')
      ? [{ field: copy.target, before: target, after: copy.none, type: 'removed' }]
      : [{ field: copy.target, before: copy.none, after: target, type: 'added' }];
  }

  return fields.slice(0, MAX_DIFF_FIELDS).map(field => {
    const before = valueToString(oldValues[field]);
    const after = valueToString(newValues[field]);
    return {
      field,
      before: before || copy.none,
      after: after || copy.none,
      type: diffType(before, after),
    };
  });
}

export function buildAuditMetadataRows(
  selected: ProductAuditLogDetail,
  departmentName: string | undefined,
  copy: AuditLogCopy,
): AuditInfoRow[] {
  const metadata = asRecord(selected.metadata);
  const rows: AuditInfoRow[] = [
    [copy.department, selected.entityDisplayName || departmentName || copy.none],
    [copy.entity, labelEntity(selected.entityType, copy)],
  ];
  if (selected.entityId) rows.push(['Entity ID', selected.entityId, true]);
  if (selected.departmentId != null) rows.push(['Department ID', String(selected.departmentId), true]);
  if (selected.correlationId) rows.push([copy.correlationId, selected.correlationId, true]);
  Object.entries(metadata)
    .slice(0, MAX_METADATA_ROWS)
    .forEach(([key, value]) => rows.push([labelField(key, copy), valueToString(value) || copy.none]));
  return rows;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function valueToString(value: unknown): string {
  if (value == null) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (Array.isArray(value)) return value.map(valueToString).filter(Boolean).join(', ');
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

export function formatAuditDate(value: string, locale: string) {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(getDateLocale(locale), {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

export function parseUserAgent(userAgent?: string | null) {
  if (!userAgent) return { browser: '', device: '' };
  const browserMatch = userAgent.match(/(Chrome|Firefox|Safari|Edg|Edge)\/([\d.]+)/);
  const browser = browserMatch
    ? `${browserMatch[1] === 'Edg' ? 'Edge' : browserMatch[1]} ${browserMatch[2].split('.')[0]}`
    : '';
  const device = /Mobile|Android|iPhone/i.test(userAgent) ? 'Mobile' : 'Desktop';
  return { browser, device };
}

export type AuditTone = 'danger' | 'warning' | 'success';

const TONE_CLASSES: Record<AuditTone, Record<Theme, string>> = {
  danger: {
    light: 'border-red-200 bg-red-50 text-red-700',
    dark: 'border-red-500/20 bg-red-950/30 text-red-300',
  },
  warning: {
    light: 'border-amber-200 bg-amber-50 text-amber-700',
    dark: 'border-amber-500/20 bg-amber-950/30 text-amber-300',
  },
  success: {
    light: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    dark: 'border-emerald-500/20 bg-emerald-950/30 text-emerald-300',
  },
};

export const auditToneClass = (tone: AuditTone, theme: Theme) => TONE_CLASSES[tone][theme];

/** Null for events that need no attention. */
export function severityTone(severity: string): AuditTone | null {
  if (severity === 'Critical') return 'danger';
  if (severity === 'Warning') return 'warning';
  return null;
}

/** Severity comes first; harmless additions are green, everything else has no tone of its own. */
export function eventTone(event: Pick<ProductAuditLogListItem, 'severity' | 'action'>): AuditTone | null {
  const added = event.action.includes('Added') || event.action.includes('Created');
  return severityTone(event.severity) ?? (added ? 'success' : null);
}
