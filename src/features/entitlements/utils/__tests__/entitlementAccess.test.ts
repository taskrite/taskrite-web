import {
  canUseEntitlement,
  findEntitlementRecord,
  isEntitlementEnabled,
  isEntitlementInstalled,
} from '../entitlementAccess';

describe('entitlementAccess', () => {
  it('finds records by future featureKey or legacy pluginKey', () => {
    const records = [
      { featureKey: 'Feature_A', canUse: true },
      { pluginKey: 'Feature_B', isEnabled: true },
    ];

    expect(findEntitlementRecord(records, 'feature_a')?.featureKey).toBe('Feature_A');
    expect(findEntitlementRecord(records, 'feature_b')?.pluginKey).toBe('Feature_B');
  });

  it('treats subscription-style allow fields as enabled', () => {
    expect(isEntitlementEnabled({ featureKey: 'Feature_A', canUse: true })).toBe(true);
    expect(isEntitlementEnabled({ featureKey: 'Feature_A', allowed: true })).toBe(true);
    expect(isEntitlementEnabled({ featureKey: 'Feature_A', isEnabled: false })).toBe(false);
  });

  it('keeps installed fallback disabled unless explicitly requested', () => {
    const accessItems = [{ pluginKey: 'Customer_Ticket', isInstalled: true }];
    const installItems = [{ pluginKey: 'Customer_Ticket', installed: true }];

    expect(isEntitlementInstalled(accessItems[0])).toBe(true);
    expect(canUseEntitlement(accessItems, installItems, 'Customer_Ticket')).toBe(false);
    expect(canUseEntitlement(accessItems, installItems, 'Customer_Ticket', { includeInstalledFallback: true })).toBe(
      true,
    );
  });

  it('prefers explicit enabled access without requiring install data', () => {
    expect(canUseEntitlement([{ pluginKey: 'Feature_B', enabled: true }], [], 'Feature_B')).toBe(true);
  });
});
