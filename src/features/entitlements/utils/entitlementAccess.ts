import type { EntitlementAccessOptions, EntitlementFeatureKey, EntitlementRecord } from '../types';

function normalizeKey(value: unknown) {
  return String(value ?? '')
    .trim()
    .toLowerCase();
}

function getRecordKey(record: EntitlementRecord) {
  return normalizeKey(record.featureKey ?? record.pluginKey ?? record.key ?? record.id);
}

export function findEntitlementRecord(
  items: EntitlementRecord[],
  featureKey: EntitlementFeatureKey,
): EntitlementRecord | undefined {
  const normalizedFeatureKey = normalizeKey(featureKey);
  return items.find(item => getRecordKey(item) === normalizedFeatureKey);
}

export function isEntitlementEnabled(record: EntitlementRecord | undefined): boolean {
  return Boolean(record?.canUse || record?.allowed || record?.isEnabled || record?.enabled);
}

export function isEntitlementInstalled(record: EntitlementRecord | undefined): boolean {
  return Boolean(record?.isInstalled || record?.installed);
}

export function canUseEntitlement(
  accessItems: EntitlementRecord[],
  installItems: EntitlementRecord[],
  featureKey: EntitlementFeatureKey,
  options: EntitlementAccessOptions = {},
) {
  const accessRecord = findEntitlementRecord(accessItems, featureKey);
  if (isEntitlementEnabled(accessRecord)) return true;

  if (!options.includeInstalledFallback) return false;

  const installRecord = findEntitlementRecord(installItems, featureKey);
  return (
    isEntitlementInstalled(accessRecord) || isEntitlementInstalled(installRecord) || isEntitlementEnabled(installRecord)
  );
}
