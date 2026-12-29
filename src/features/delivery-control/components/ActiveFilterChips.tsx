import React from 'react';
import { useI18n } from '@/context/LanguageContext';
import { useTheme } from '@/context/ThemeContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import {
  activeFilters,
  DEFAULT_FILTERS,
  quickViewLabelKey,
  signalFilterLabelKey,
  type ChipFilter,
  type DeliveryFilters,
} from '../utils/deliveryFilters';
import { priorityLabel } from '../utils/workItem';
import { dueWindowLabelKey } from './DueWindowPicker';

/** One chip per filter that narrows the list; a click removes that filter. */
export function ActiveFilterChips({
  filters,
  onChange,
}: {
  filters: DeliveryFilters;
  onChange: (changes: Partial<DeliveryFilters>) => void;
}) {
  const { t, locale } = useI18n();
  const { theme } = useTheme();
  const workspace = getWorkspaceStyles(theme);
  const active = activeFilters(filters);
  if (active.length === 0) return null;

  const labels: Record<ChipFilter, () => string> = {
    quickView: () => t(quickViewLabelKey(filters.quickView)),
    search: () => `${t('deliveryWorkspace.search').replace('...', '')}: ${filters.search.trim()}`,
    priority: () => `${t('deliveryWorkspace.priority')}: ${priorityLabel(filters.priority, locale)}`,
    signal: () => `${t('deliveryWorkspace.signal')}: ${t(signalFilterLabelKey(filters.signal))}`,
    dueWindowDays: () => `${t('deliveryWorkspace.dueWindow')} · ${t(dueWindowLabelKey(filters.dueWindowDays))}`,
  };

  return (
    <div className={`flex flex-wrap items-center gap-2 border-b px-4 py-2.5 ${workspace.border}`}>
      <span className={`text-[11px] font-semibold uppercase tracking-[0.12em] ${workspace.textMuted}`}>
        {t('deliveryWorkspace.activeFilters')}
      </span>
      {active.map(filter => {
        const label = labels[filter]();
        return (
          <button
            key={filter}
            type="button"
            aria-label={t('deliveryWave.removeFilter', { label })}
            onClick={() => onChange({ [filter]: DEFAULT_FILTERS[filter] })}
            className="enterprise-filter-chip"
          >
            {label} <span aria-hidden="true">×</span>
          </button>
        );
      })}
    </div>
  );
}
