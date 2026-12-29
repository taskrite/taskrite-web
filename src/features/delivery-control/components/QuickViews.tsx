import React from 'react';
import { useI18n } from '@/context/LanguageContext';
import { useTheme } from '@/context/ThemeContext';
import { useWorkspaceExperience } from '@/context/WorkspaceExperienceContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { quickViewLabelKey, type DeliveryFilters } from '../utils/deliveryFilters';

const ANALYST_VIEWS = ['clarification', 'unresolved', 'acceptance', 'slaRisk'];
const DEFAULT_VIEWS = ['risk', 'week', 'blocked', 'decision'];

/** Ready-made filters for the user's role; choosing the active one again turns it off. */
export function QuickViews({
  active,
  decisionTracking,
  onChange,
}: {
  active: string;
  decisionTracking: boolean;
  onChange: (changes: Partial<DeliveryFilters>) => void;
}) {
  const { t } = useI18n();
  const { theme } = useTheme();
  const { productRoleName } = useWorkspaceExperience();
  const workspace = getWorkspaceStyles(theme);
  const views = productRoleName === 'Business Analyst' ? ANALYST_VIEWS : DEFAULT_VIEWS;
  return (
    <div role="group" className="delivery-quick-views" aria-label={t('deliveryWorkspace.quickViews')}>
      <span className={`text-xs font-semibold ${workspace.textSecondary}`}>{t('deliveryWorkspace.quickViews')}</span>
      {views.map(view => (
        <button
          type="button"
          key={view}
          disabled={view === 'decision' && !decisionTracking}
          title={view === 'decision' ? t('deliveryWorkspace.missingDecision') : undefined}
          aria-pressed={active === view}
          onClick={() => onChange({ tab: 'all', quickView: active === view ? 'all' : view, signal: 'all' })}
          className={`rounded-md border px-3 py-1.5 text-xs font-semibold disabled:opacity-50 ${workspace.buttonSecondary}`}
        >
          {t(quickViewLabelKey(view))}
        </button>
      ))}
    </div>
  );
}
