import { getT } from '@/i18n';
import type { DashboardData } from '../types';
import { dashboardActivityKind } from './widgetContent';
import { supportStatusText } from './supportText';

type Activity = DashboardData['recentActivities'][number];
type Locale = 'tr' | 'en';

function fieldLabel(field: string, locale: Locale) {
  const key = `dashboardEnterprise.activityScope.fields.${field}`;
  const label = getT(locale)(key);
  return label === key ? field : label;
}

function describeAction({ action, field }: Activity, locale: Locale) {
  const t = getT(locale);
  if (action?.toLowerCase().includes('created')) return t('dashboardEnterprise.activityScope.created');
  if (field) return t('dashboardEnterprise.activityScope.updated', { field: fieldLabel(field, locale) });
  return action ? t('dashboardEnterprise.activityScope.changed') : '';
}

function describeNewValue({ field, value }: Activity, locale: Locale) {
  if (!field || !value) return '';
  const text = field.toLowerCase() === 'status' ? supportStatusText(locale, value) || value : value;
  return ` → ${text}`;
}

/** Who did what, for example "You · Status updated → Open". */
export function describeActivity(activity: Activity, locale: Locale) {
  const t = getT(locale);
  const who = activity.isSelf ? t('dashboardEnterprise.activityScope.you') : activity.user;
  const action = describeAction(activity, locale);
  const text = action
    ? [who, `${action}${describeNewValue(activity, locale)}`]
    : [t(`dashboardEnterprise.activity.${dashboardActivityKind(activity.type)}`), who];
  return text.filter(Boolean).join(' · ');
}

/** Route that opens the record in its drawer; null when the record is unknown. */
export function activityPath({ type, sourceId }: Activity) {
  const id = encodeURIComponent(String(sourceId ?? '').replace(/^(task|ticket|sup)-/i, ''));
  if (!id) return null;
  const kind = dashboardActivityKind(type);
  if (kind === 'task') return `/crm/task-management?taskId=${id}&taskDrawer=1`;
  if (kind === 'ticket') return `/crm/support-tickets?ticketId=${id}&ticketDrawer=1`;
  return null;
}
