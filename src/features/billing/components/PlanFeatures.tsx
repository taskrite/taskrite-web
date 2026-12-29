import React from 'react';
import clsx from 'clsx';
import Check from '@/components/icons/material/Check';
import { WorkspaceButton } from '@/components/ui/WorkspaceUI';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import type { BillingFeature } from '../types';
import { billingText, formatNumber, type Translate } from '../utils/billingText';
import { FEATURE_GROUPS, featureMetadata, formatStorage, readableKey } from '../utils/billingViewModel';
import { BillingPanel, type BillingSectionProps } from './BillingPanel';

const COLLAPSED_FEATURE_COUNT = 6;

function hasQuota(feature: BillingFeature) {
  return Boolean(featureMetadata(feature)?.quota) || feature.limitValue != null;
}

/** The limit shown next to a feature; null for an included feature without one. */
function featureValue(feature: BillingFeature, locale: string, t: Translate) {
  if (!feature.isEnabled) return billingText(t, 'notIncluded');
  if (!hasQuota(feature)) return null;
  if (feature.limitValue == null) return billingText(t, 'unlimited');
  return featureMetadata(feature)?.storage
    ? formatStorage(feature.limitValue, locale)
    : formatNumber(feature.limitValue, locale);
}

export function PlanFeatures({ overview, theme, locale, t }: BillingSectionProps) {
  const [expanded, setExpanded] = React.useState(false);
  const id = React.useId();
  const styles = getWorkspaceStyles(theme);
  const features = overview.features ?? [];
  const visible = expanded ? features : features.slice(0, COLLAPSED_FEATURE_COUNT);
  return (
    <BillingPanel theme={theme} title={billingText(t, 'features')} description={billingText(t, 'featuresDescription')}>
      <div id={id} className="mt-5 grid grid-cols-1 gap-x-10 gap-y-6 md:grid-cols-2">
        {FEATURE_GROUPS.map(group => {
          const items = visible.filter(feature => (featureMetadata(feature)?.group ?? 'organization') === group);
          if (!items.length) return null;
          return (
            <div key={group} className="min-w-0">
              <h3 className={clsx('mb-2 text-xs font-semibold uppercase tracking-wide', styles.textSecondary)}>
                {billingText(t, group === 'storage' ? 'storageGroup' : group)}
              </h3>
              <ul className="space-y-2.5">
                {items.map((feature, index) => {
                  const meta = featureMetadata(feature);
                  const label = meta ? billingText(t, meta.label) : readableKey(feature.featureKey);
                  const isQuota = hasQuota(feature);
                  const value = featureValue(feature, locale, t);
                  return (
                    <li
                      key={`${feature.featureKey}-${index}`}
                      className="flex items-start justify-between gap-3 text-sm"
                    >
                      <span className="flex min-w-0 items-start gap-2">
                        {!isQuota && feature.isEnabled && (
                          <Check
                            className={theme === 'dark' ? 'text-emerald-300' : 'text-emerald-600'}
                            sx={{ fontSize: 16, marginTop: '2px' }}
                          />
                        )}
                        <span className="break-words">{label}</span>
                      </span>
                      {value && (
                        <span className={clsx('shrink-0 text-right tabular-nums', styles.textSecondary)}>{value}</span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </div>
      {!features.length && <p className={clsx('text-sm', styles.textSecondary)}>{billingText(t, 'noFeatures')}</p>}
      {features.length > COLLAPSED_FEATURE_COUNT && (
        <WorkspaceButton
          theme={theme}
          variant="ghost"
          className="mt-5"
          aria-expanded={expanded}
          aria-controls={id}
          onClick={() => setExpanded(value => !value)}
        >
          {billingText(t, expanded ? 'lessFeatures' : 'allFeatures')}
        </WorkspaceButton>
      )}
    </BillingPanel>
  );
}
