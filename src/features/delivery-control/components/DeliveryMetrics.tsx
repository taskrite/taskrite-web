import React from 'react';
import { useI18n } from '@/context/LanguageContext';
import type { DeliveryData } from '../api/deliveryControlApi';
import type { DeliveryFilters, SignalFilter } from '../utils/deliveryFilters';

type Metric = {
  key: string;
  labelKey: string;
  value: 'activeWork' | 'atRisk' | 'dueSoon' | 'overdue';
  tone: 'info' | 'warning' | 'danger';
  signal: SignalFilter;
};

/** Each figure is also a shortcut to the work it counts. */
const METRICS: Metric[] = [
  { key: 'tracked', labelKey: 'deliveryWorkspace.trackedWork', value: 'activeWork', tone: 'info', signal: 'all' },
  { key: 'risk', labelKey: 'deliveryWorkspace.needsAttention', value: 'atRisk', tone: 'warning', signal: 'risk' },
  { key: 'due', labelKey: 'deliveryWorkspace.dueSoon', value: 'dueSoon', tone: 'warning', signal: 'dueSoon' },
  { key: 'overdue', labelKey: 'deliveryWorkspace.overdue', value: 'overdue', tone: 'danger', signal: 'overdue' },
];

export function DeliveryMetrics({
  summary,
  filters,
  onChange,
}: {
  summary: DeliveryData['summary'];
  filters: DeliveryFilters;
  onChange: (changes: Partial<DeliveryFilters>) => void;
}) {
  const { t, locale } = useI18n();
  const showsAllWork = filters.tab === 'all' && filters.quickView === 'all';
  return (
    <section aria-label={t('deliveryWave.metrics')}>
      <div className="delivery-metrics enterprise-metric-grid">
        {METRICS.map(({ key, labelKey, value, tone, signal }) => {
          const { total, tasks, tickets } = summary[value];
          return (
            <button
              key={key}
              type="button"
              onClick={() => onChange({ quickView: 'all', tab: 'all', signal })}
              aria-pressed={showsAllWork && filters.signal === signal}
              data-tone={tone}
              className="delivery-metric enterprise-metric"
            >
              <span className="enterprise-metric-label">{t(labelKey)}</span>
              <strong className="enterprise-metric-value">{total.toLocaleString(locale)}</strong>
              <span className="delivery-metric-breakdown">
                {t('deliveryWave.breakdown', {
                  tasks: tasks.toLocaleString(locale),
                  tickets: tickets.toLocaleString(locale),
                })}
              </span>
              <span className="enterprise-metric-hint">{t(`deliveryWave.metric.${key}`)}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
