import API_URLS from '@/config/apiConfig';
import type { EntitlementRecord } from '@/features/entitlements';
import { authGet } from '@/lib/api/apiClient';
import { SESSION_SCOPE_RESET_EVENT } from '@/lib/auth/sessionScope';

export type PluginAccessRecord = EntitlementRecord;

export interface PluginAccessSnapshot {
  accessItems: PluginAccessRecord[];
  installItems: PluginAccessRecord[];
  fetchedAt: number;
}

const PLUGIN_ACCESS_CACHE_TTL_MS = 60 * 1000;
export const PLUGIN_ACCESS_CHANGED_EVENT = 'taskrite:plugin-access-changed';

let cachedSnapshot: PluginAccessSnapshot | null = null;
let inFlightSnapshotPromise: Promise<PluginAccessSnapshot> | null = null;
let scopeVersion = 0;
if (typeof window !== 'undefined') window.addEventListener(SESSION_SCOPE_RESET_EVENT, invalidatePluginAccessSnapshot);

function toPluginAccessRecords(data: unknown): PluginAccessRecord[] {
  const features = (data as { features?: unknown })?.features;
  if (!Array.isArray(features)) return [];

  return features
    .map(feature => feature as { featureKey?: unknown; isEnabled?: unknown })
    .filter(feature => String(feature.featureKey ?? '').trim())
    .map(feature => ({
      featureKey: String(feature.featureKey),
      isEnabled: Boolean(feature.isEnabled),
    }));
}

function hasFreshSnapshot(snapshot: PluginAccessSnapshot | null): snapshot is PluginAccessSnapshot {
  return Boolean(snapshot && Date.now() - snapshot.fetchedAt < PLUGIN_ACCESS_CACHE_TTL_MS);
}

export function getCachedPluginAccessSnapshot(): PluginAccessSnapshot | null {
  return hasFreshSnapshot(cachedSnapshot) ? cachedSnapshot : null;
}

export function invalidatePluginAccessSnapshot(): void {
  scopeVersion += 1;
  cachedSnapshot = null;
  inFlightSnapshotPromise = null;
}

export async function loadPluginAccessSnapshot(): Promise<PluginAccessSnapshot> {
  const freshSnapshot = getCachedPluginAccessSnapshot();
  if (freshSnapshot) {
    return freshSnapshot;
  }

  if (inFlightSnapshotPromise) {
    return inFlightSnapshotPromise;
  }

  const version = scopeVersion;
  const request = (async () => {
    const response = await authGet(API_URLS.accountEntitlementsCurrent);
    const data = response.ok ? await response.json().catch(() => null) : null;
    const accessItems = toPluginAccessRecords(data);

    const nextSnapshot: PluginAccessSnapshot = {
      accessItems,
      installItems: accessItems,
      fetchedAt: Date.now(),
    };

    if (version !== scopeVersion) throw new DOMException('Session changed', 'AbortError');
    cachedSnapshot = nextSnapshot;
    return nextSnapshot;
  })();
  inFlightSnapshotPromise = request;

  try {
    return await inFlightSnapshotPromise;
  } finally {
    if (inFlightSnapshotPromise === request) inFlightSnapshotPromise = null;
  }
}
