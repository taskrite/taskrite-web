import React from 'react';
import { useI18n } from '@/context/LanguageContext';
import { useTheme } from '@/context/ThemeContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { isNarrowed, type DeliveryFilters } from '../utils/deliveryFilters';

const PANEL = { light: 'border-slate-200 bg-slate-50', dark: 'border-slate-800 bg-slate-950/45' };

function descriptionKey(filters: DeliveryFilters): string {
  // Nothing at risk is good news, not a filter that is too strict.
  if (filters.tab === 'attention' || filters.signal === 'risk') return 'deliveryWorkspace.emptyRisk';
  return isNarrowed(filters) ? 'deliveryWorkspace.emptyDescription' : 'deliveryWorkspace.emptyAllDescription';
}

export function EmptyWorklist({ filters, onClear }: { filters: DeliveryFilters; onClear: () => void }) {
  const { t } = useI18n();
  const { theme } = useTheme();
  const workspace = getWorkspaceStyles(theme);
  const narrowed = isNarrowed(filters);
  return (
    <div className={`m-4 rounded-md border px-5 py-8 text-center ${PANEL[theme]}`}>
      <div className={`text-sm font-semibold ${workspace.textPrimary}`}>
        {t(narrowed ? 'deliveryWorkspace.emptyTitle' : 'deliveryWorkspace.emptyAll')}
      </div>
      <p className={`mx-auto mt-1.5 max-w-md text-xs leading-5 ${workspace.textSecondary}`}>
        {t(descriptionKey(filters))}
      </p>
      {narrowed ? (
        <div className="mt-4">
          <button
            type="button"
            onClick={onClear}
            className={`rounded-md border px-3 py-2 text-xs font-semibold ${workspace.buttonSecondary}`}
          >
            {t('deliveryWorkspace.reset')}
          </button>
        </div>
      ) : null}
    </div>
  );
}
