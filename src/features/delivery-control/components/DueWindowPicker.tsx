import React from 'react';
import { useI18n } from '@/context/LanguageContext';
import { useTheme } from '@/context/ThemeContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';

const OPTIONS = [
  { days: 1, labelKey: 'deliveryWorkspace.hours24' },
  { days: 3, labelKey: 'deliveryWorkspace.days3' },
  { days: 7, labelKey: 'deliveryWorkspace.days7' },
];
const SELECTED = { light: 'bg-slate-900 text-white shadow-sm', dark: 'bg-slate-100 text-slate-900 shadow-sm' };

export const dueWindowLabelKey = (days: number) => OPTIONS.find(option => option.days === days)?.labelKey ?? '';

/** How far ahead a deadline counts as "due soon". */
export function DueWindowPicker({ days, onChange }: { days: number; onChange: (days: number) => void }) {
  const { t } = useI18n();
  const { theme } = useTheme();
  const workspace = getWorkspaceStyles(theme);
  return (
    <div role="group" aria-label={t('deliveryWorkspace.dueWindow')} className={`delivery-window ${workspace.tab}`}>
      <span className={`px-2 ${workspace.textMuted}`}>{t('deliveryWorkspace.dueWindow')}</span>
      {OPTIONS.map(option => (
        <button
          key={option.days}
          type="button"
          aria-pressed={days === option.days}
          onClick={() => onChange(option.days)}
          className={`rounded-md px-2.5 py-1.5 transition ${days === option.days ? SELECTED[theme] : workspace.textSecondary}`}
        >
          {t(option.labelKey)}
        </button>
      ))}
    </div>
  );
}
