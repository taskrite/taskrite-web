import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { useProfileText } from '../hooks/useProfileText';
import { Section, smallButton, type ThemeMode } from './ProfileSection';

export function PreferencesTab({
  theme,
  locale,
  onLocale,
  onTheme,
  onOpenPreferences,
}: {
  theme: ThemeMode;
  locale: 'tr' | 'en';
  onLocale: (locale: 'tr' | 'en') => void;
  onTheme: () => void;
  onOpenPreferences: () => void;
}) {
  const label = useProfileText();
  const workspace = getWorkspaceStyles(theme);
  return (
    <Section
      theme={theme}
      title={label('preferences')}
      subtitle={label('languageThemeApplyImmediately')}
      action={
        <button type="button" onClick={onOpenPreferences} className={smallButton(theme)}>
          {label('openPreferences')}
        </button>
      }
    >
      <div className="profile-columns">
        <label className="grid gap-2 text-sm">
          {label('language')}
          <select
            className={`w-full min-w-0 rounded-md border p-2 ${workspace.input}`}
            value={locale}
            onChange={event => onLocale(event.target.value as 'tr' | 'en')}
          >
            <option value="en">English</option>
            <option value="tr">Türkçe</option>
          </select>
        </label>
        <label className="grid gap-2 text-sm">
          {label('theme')}
          <select
            className={`w-full min-w-0 rounded-md border p-2 ${workspace.input}`}
            value={theme}
            onChange={() => onTheme()}
          >
            <option value="light">{label('light')}</option>
            <option value="dark">{label('dark')}</option>
          </select>
        </label>
      </div>
    </Section>
  );
}
