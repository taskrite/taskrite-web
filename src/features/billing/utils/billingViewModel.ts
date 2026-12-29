import type { BillingFeature, BillingOverview, BillingUsage } from '../types';

export const BILLING_DISPLAY_CURRENCY = 'USD';

export function normalizeMetricKey(value?: string) {
  return String(value ?? '')
    .trim()
    .toLowerCase();
}

function formatMb(value?: number | null) {
  const mb = value ?? 0;
  if (mb >= 1024) {
    const gb = mb / 1024;
    return `${Number.isInteger(gb) ? gb.toFixed(0) : gb.toFixed(1)} GB`;
  }
  return `${mb} MB`;
}

// Presentation warning only; enforcement remains in BillingService/BillingUsageDto.
const APPROACHING_LIMIT_RATIO = 0.9;

export function isUnlimitedUsage(usage: BillingUsage) {
  return usage.isUnlimited === true || usage.limitValue == null;
}

export function usagePercent(usage: BillingUsage | null) {
  if (!usage || isUnlimitedUsage(usage)) return 0;
  if (usage.limitValue! <= 0) return 100;
  return Math.max(0, Math.min(100, ((usage.usedValue ?? 0) / usage.limitValue!) * 100));
}

export type UsageTone = 'info' | 'success' | 'warning' | 'danger';

export function usageTone(usage: BillingUsage | null): UsageTone {
  if (!usage || isUnlimitedUsage(usage)) return 'info';
  if (usage.isExceeded || (usage.usedValue ?? 0) >= usage.limitValue!) return 'danger';
  return usagePercent(usage) >= APPROACHING_LIMIT_RATIO * 100 ? 'warning' : 'success';
}

export function formatUsagePercent(usage: BillingUsage, locale: string) {
  const percent = usagePercent(usage);
  const percentFormat = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 });
  return percent > 0 && percent < 0.1 ? `<${percentFormat.format(0.001)}` : percentFormat.format(percent / 100);
}

export function formatStorage(value: number, locale: string) {
  const [amount, unit] = value >= 1024 ? [value / 1024, 'GB'] : [value, 'MB'];
  return `${new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(amount)} ${unit}`;
}

/** The limits shown as usage bars, with the text key of each label. */
export const USAGE_METRICS = [
  { key: 'MaxUsers', label: 'members' },
  { key: 'MaxProducts', label: 'products' },
  { key: 'StorageMb', label: 'storage' },
  { key: 'MaxDepartments', label: 'departments' },
] as const;

export const FEATURE_GROUPS = ['organization', 'tasks', 'collaboration', 'storage', 'limits'] as const;
type FeatureGroup = (typeof FEATURE_GROUPS)[number];

type FeatureMetadata = { label: string; group: FeatureGroup; storage?: boolean; quota?: boolean };
const FEATURE_METADATA: Record<string, FeatureMetadata> = {
  core: { label: 'core', group: 'organization' },
  maxusers: { label: 'members', group: 'limits', quota: true },
  maxproducts: { label: 'products', group: 'limits', quota: true },
  maxdepartments: { label: 'departments', group: 'limits', quota: true },
  maxcolumns: { label: 'columns', group: 'tasks', quota: true },
  maxtasks: { label: 'taskLimit', group: 'tasks', quota: true },
  tasks: { label: 'taskManagement', group: 'tasks' },
  taskmanagement: { label: 'taskManagement', group: 'tasks' },
  productmanagement: { label: 'productManagement', group: 'tasks' },
  collaboration: { label: 'collaboration', group: 'collaboration' },
  teamcollaboration: { label: 'collaboration', group: 'collaboration' },
  groupchat: { label: 'groupChat', group: 'collaboration' },
  customer_ticket: { label: 'customerTickets', group: 'collaboration' },
  customertickets: { label: 'customerTickets', group: 'collaboration' },
  advancedreporting: { label: 'reporting', group: 'tasks' },
  storagemb: { label: 'storage', group: 'storage', storage: true, quota: true },
  maxuploadfilemb: { label: 'upload', group: 'storage', storage: true, quota: true },
};

export function readableKey(key?: string) {
  return key?.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_-]/g, ' ') || '—';
}

/** Presentation details of a feature; undefined for one this version does not know. */
export function featureMetadata(feature: BillingFeature): FeatureMetadata | undefined {
  return FEATURE_METADATA[normalizeMetricKey(feature.featureKey)];
}

export function isFreePlan(overview: BillingOverview) {
  return normalizeMetricKey(overview.planCode) === 'free' && overview.priceMonthlyDecimal === 0;
}

const withLimit = (name: string, limit: string | number | null) => (limit === null ? name : `${name} (${limit})`);

/** Short English label for the plan cards of the checkout. */
export function featureLabel(feature: BillingFeature) {
  const { limitValue } = feature;
  const limit = limitValue ?? null;
  const storageLimit = limitValue == null ? null : formatMb(limitValue);
  switch (normalizeMetricKey(feature.featureKey)) {
    case 'storagemb':
      return withLimit('Storage', storageLimit);
    case 'maxuploadfilemb':
      return withLimit('Max file', storageLimit);
    case 'maxproducts':
      return withLimit('Products', limit);
    case 'maxusers':
      return withLimit('Users', limit);
    default:
      return feature.featureKey || '-';
  }
}
