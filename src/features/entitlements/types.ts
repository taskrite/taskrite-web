import type { PluginFeatureKey } from './pluginFeatureKeys';

export type EntitlementFeatureKey = PluginFeatureKey | string;

export type EntitlementRecord = {
  pluginKey?: string;
  featureKey?: string;
  key?: string;
  id?: string;
  isInstalled?: boolean;
  installed?: boolean;
  isLicensed?: boolean;
  licensed?: boolean;
  isEnabled?: boolean;
  enabled?: boolean;
  canUse?: boolean;
  allowed?: boolean;
  source?: 'license' | 'subscription' | 'override' | string;
  reason?: string | null;
};

export type EntitlementAccessOptions = {
  includeInstalledFallback?: boolean;
};
