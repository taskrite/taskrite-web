import React from 'react';
import { useI18n } from '@/context/LanguageContext';
import type { DeliveryItem } from '../api/deliveryControlApi';
import { describeTarget, slaElapsedPercent } from '../utils/dueTarget';
import { deliveryPresentation } from '../utils/riskModel';

export function DueCell({ item }: { item: DeliveryItem }) {
  const { t, locale } = useI18n();
  const elapsed = slaElapsedPercent(item);
  return (
    <div>
      <span>{describeTarget(item, locale)}</span>
      {elapsed != null && (
        <div
          role="progressbar"
          aria-label={t('deliveryWorkspace.elapsed')}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={elapsed}
          className="delivery-sla-progress"
        >
          <div data-breach={deliveryPresentation(item).activeBreach || undefined} style={{ width: `${elapsed}%` }} />
        </div>
      )}
    </div>
  );
}
