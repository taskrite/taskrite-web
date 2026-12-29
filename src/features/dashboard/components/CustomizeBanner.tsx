import { EnterpriseButton } from '@/components/ui/EnterpriseButton';
import { getT } from '@/i18n';
import type { DashboardCopy } from '../utils/dashboardCopy';
import type { DashboardProfile } from '../utils/dashboardPersonalization';
import { softTone, type ThemeMode } from './toneClasses';

const PROFILES: DashboardProfile[] = ['personal', 'team', 'management'];

type CustomizeBannerProps = {
  theme: ThemeMode;
  locale: 'tr' | 'en';
  copy: DashboardCopy;
  saving: boolean;
  saveStatus?: 'saved' | 'error' | null;
  hasUnsavedChanges: boolean;
  panelOpen: boolean;
  onOpenPanel: () => void;
  onReset?: () => void;
  onFit?: () => void;
  onProfileApply?: (profile: DashboardProfile) => void;
  onCancel?: () => void;
  onSave?: () => void;
};

export function CustomizeBanner({
  theme,
  locale,
  copy,
  saving,
  saveStatus,
  hasUnsavedChanges,
  panelOpen,
  onOpenPanel,
  onReset,
  onFit,
  onProfileApply,
  onCancel,
  onSave,
}: CustomizeBannerProps) {
  const t = getT(locale);
  const buttonClass = `rounded-lg border px-3 py-2 text-xs font-semibold ${softTone(theme, 'slate')}`;
  return (
    <section
      aria-label={copy.customizeDashboard}
      className={`dashboard-edit-banner rounded-lg border px-4 py-3 ${theme === 'dark' ? 'border-blue-500/30 bg-blue-500/5' : 'border-blue-200 bg-blue-50/70'}`}
    >
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p className="text-sm font-semibold de-dashboard-primary">{copy.customizeDashboard}</p>
          <p className="mt-1 text-xs de-dashboard-muted">{copy.customizeHint}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <DraftStatus theme={theme} copy={copy} saveStatus={saveStatus} hasUnsavedChanges={hasUnsavedChanges} />
          <button
            type="button"
            onClick={onOpenPanel}
            disabled={saving}
            aria-pressed={panelOpen}
            className={buttonClass}
          >
            {t('dashboardEnterprise.panel.open')}
          </button>
          <button type="button" onClick={onReset} disabled={saving} className={buttonClass}>
            {copy.restore}
          </button>
          {onFit && (
            <button
              type="button"
              onClick={onFit}
              disabled={saving}
              className="rounded-lg border px-3 py-2 text-xs font-semibold"
            >
              {t('dashboardEnterprise.fit')}
            </button>
          )}
          {onProfileApply && (
            <select
              aria-label={t('dashboardEnterprise.profile')}
              value=""
              disabled={saving}
              onChange={event => onProfileApply(event.target.value as DashboardProfile)}
              className="rounded-lg border bg-transparent px-2 py-2 text-xs"
            >
              <option value="" disabled>
                {t('dashboardEnterprise.profile')}
              </option>
              {PROFILES.map(profile => (
                <option key={profile} value={profile}>
                  {t(`dashboardEnterprise.${profile}`)}
                </option>
              ))}
            </select>
          )}
          <span className="dashboard-edit-divider" aria-hidden="true" />
          <button
            type="button"
            onClick={onCancel}
            disabled={saving}
            className={`rounded-lg border px-3 py-2 text-xs font-semibold disabled:opacity-60 ${softTone(theme, 'slate')}`}
          >
            {copy.cancel}
          </button>
          <EnterpriseButton
            theme={theme}
            variant="primary"
            type="button"
            onClick={onSave}
            disabled={saving || !hasUnsavedChanges}
          >
            {saving ? copy.saving : copy.saveChanges}
          </EnterpriseButton>
        </div>
      </div>
    </section>
  );
}

/** The result of the last save wins over the general "unsaved changes" state. */
function DraftStatus({
  theme,
  copy,
  saveStatus,
  hasUnsavedChanges,
}: Pick<CustomizeBannerProps, 'theme' | 'copy' | 'saveStatus' | 'hasUnsavedChanges'>) {
  const chip = (tone: 'green' | 'amber' | 'red', text: string) => (
    <span className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${softTone(theme, tone)}`}>{text}</span>
  );
  if (saveStatus === 'error') return chip('red', copy.saveFailed);
  if (!saveStatus && hasUnsavedChanges) return chip('amber', copy.unsavedChanges);
  return chip('green', copy.saved);
}
