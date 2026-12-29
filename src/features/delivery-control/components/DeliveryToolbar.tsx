import React from 'react';
import { WorkspaceButton } from '@/components/ui/WorkspaceUI';
import { useI18n } from '@/context/LanguageContext';
import { useTheme } from '@/context/ThemeContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { signalFilterLabelKey, type DeliveryFilters, type SignalFilter, type WorkTab } from '../utils/deliveryFilters';
import { priorityLabel } from '../utils/workItem';

const TABS: ReadonlyArray<{ id: WorkTab; labelKey: string }> = [
  { id: 'all', labelKey: 'deliveryWorkspace.allWork' },
  { id: 'tasks', labelKey: 'deliveryWorkspace.developments' },
  { id: 'tickets', labelKey: 'deliveryWorkspace.requests' },
  { id: 'attention', labelKey: 'deliveryWorkspace.attention' },
];
const PRIORITIES = ['critical', 'high', 'medium', 'low'];
const SIGNALS: SignalFilter[] = [
  'all',
  'risk',
  'overdue',
  'blocked',
  'atRisk',
  'needsReview',
  'dueSoon',
  'stale',
  'onTrack',
];

export function DeliveryToolbar({
  filters,
  onChange,
  onSearch,
  onClear,
}: {
  filters: DeliveryFilters;
  onChange: (changes: Partial<DeliveryFilters>) => void;
  onSearch: (value: string) => void;
  onClear: () => void;
}) {
  const { t, locale } = useI18n();
  const { theme } = useTheme();
  const workspace = getWorkspaceStyles(theme);
  const controlClass = `enterprise-filter-control rounded-md border px-3 py-2 ${workspace.input}`;
  return (
    <div className={`delivery-toolbar border-b ${workspace.border}`}>
      <div role="group" aria-label={t('deliveryWorkspace.type')} className={`delivery-categories ${workspace.tab}`}>
        {TABS.map(tab => (
          <button
            key={tab.id}
            type="button"
            aria-pressed={filters.tab === tab.id}
            onClick={() => onChange({ tab: tab.id })}
            className="delivery-category"
          >
            {t(tab.labelKey)}
          </button>
        ))}
      </div>

      <div className="delivery-filters">
        <input
          type="search"
          value={filters.search}
          onChange={event => onSearch(event.target.value)}
          aria-label={t('deliveryWorkspace.search')}
          placeholder={t('deliveryWorkspace.search')}
          className={controlClass}
        />
        <select
          aria-label={t('deliveryWorkspace.priority')}
          value={filters.priority}
          onChange={event => onChange({ priority: event.target.value })}
          className={controlClass}
        >
          <option value="all">{t('deliveryWorkspace.priorityAll')}</option>
          {PRIORITIES.map(priority => (
            <option key={priority} value={priority}>
              {priorityLabel(priority, locale)}
            </option>
          ))}
        </select>
        <select
          aria-label={t('deliveryWorkspace.signal')}
          value={filters.signal}
          onChange={event => onChange({ signal: event.target.value as SignalFilter })}
          className={controlClass}
        >
          {SIGNALS.map(signal => (
            <option key={signal} value={signal}>
              {t(signalFilterLabelKey(signal))}
            </option>
          ))}
        </select>
        <WorkspaceButton type="button" theme={theme} className="enterprise-filter-control" onClick={onClear}>
          {t('deliveryWorkspace.reset')}
        </WorkspaceButton>
      </div>
    </div>
  );
}
