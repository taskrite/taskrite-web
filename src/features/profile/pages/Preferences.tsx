import { translate } from '@/i18n';
import React from 'react';
import { useTheme } from '@/context/ThemeContext';
import { PageHeader } from '@/components/layout/EnterpriseShell';
import { useI18n } from '@/context/LanguageContext';
import { getCookie, setCookie, CREATE_BRANCH_COOKIE, preferenceStorageNotice } from '@/lib/browser/cookies';
import {
  setNotificationPreference,
  useNotificationPreferences,
  type NotificationPreferences,
} from '@/features/notifications/utils/notificationPreferences';

function PreferenceSwitch({
  checked,
  label,
  describedBy,
  onChange,
  disabled,
}: {
  checked: boolean;
  label: string;
  describedBy?: string;
  onChange: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      aria-describedby={describedBy}
      disabled={disabled}
      onClick={onChange}
      className={`relative inline-flex h-7 w-14 shrink-0 rounded-full border transition-colors duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 disabled:cursor-not-allowed disabled:opacity-50 ${checked ? 'border-blue-600 bg-blue-600' : 'border-slate-300 bg-slate-200 dark:border-slate-600 dark:bg-slate-700'}`}
    >
      <span
        aria-hidden="true"
        className={`absolute top-0.5 inline-block h-6 w-6 rounded-full bg-white shadow transition-transform duration-200 dark:bg-slate-200 ${checked ? 'translate-x-7' : 'translate-x-0'}`}
      />
    </button>
  );
}

const Preferences: React.FC = () => {
  const { theme, toggleTheme } = useTheme();
  const { locale, setLocale } = useI18n();
  const [createBranchFirst, setCreateBranchFirst] = React.useState<boolean>(() => {
    try {
      const saved = getCookie(CREATE_BRANCH_COOKIE);
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });

  const notificationPreferences = useNotificationPreferences();
  const desktopSupported = typeof window !== 'undefined' && 'Notification' in window;
  const [desktopPermission, setDesktopPermission] = React.useState<NotificationPermission | 'unsupported'>(() =>
    desktopSupported ? Notification.permission : 'unsupported',
  );
  const desktopOn = notificationPreferences.desktop && desktopPermission === 'granted';
  const toggleDesktop = async () => {
    if (desktopOn) {
      setNotificationPreference('desktop', false);
      return;
    }
    if (!desktopSupported) return;
    // The permission prompt only ever opens from this explicit user action.
    const permission =
      Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission;
    setDesktopPermission(permission);
    if (permission === 'granted') setNotificationPreference('desktop', true);
  };
  const toggle = (key: Exclude<keyof NotificationPreferences, 'desktop'>) =>
    setNotificationPreference(key, !notificationPreferences[key]);
  const stateLabel = (on: boolean) => translate(locale, on ? 'ui.preferences.enabled' : 'ui.preferences.disabled');

  const updateBranchPreference = () => {
    const next = !createBranchFirst;
    try {
      setCookie(CREATE_BRANCH_COOKIE, String(next));
    } catch {
      /* Keep the control usable when cookies are blocked. */
    }
    setCreateBranchFirst(next);
  };

  return (
    <div className="preferences-enterprise tr-page-canvas min-h-screen w-full p-0">
      <div className="tr-page-container flex flex-col">
        {/* Same page header as the rest of the app (no separate boxed hero). */}
        <PageHeader
          theme={theme}
          flush
          title={translate(locale, 'ui.preferences.userPreferences')}
          description={translate(locale, 'ui.preferences.managePersonalSettingsHere')}
        />

        <section className="tr-settings-section" aria-labelledby="appearance-settings-title">
          <div className="tr-settings-section-heading">
            <div>
              <h2 id="appearance-settings-title" className="tr-section-title">
                {translate(locale, 'ui.preferences.appearanceLanguage')}
              </h2>
              <p className="tr-text-caption">{translate(locale, 'ui.preferences.chooseHowTaskriteLooks')}</p>
            </div>
          </div>
          <div className="tr-settings-grid">
            <article className="tr-settings-card tr-surface-panel">
              <div>
                <h3 className="tr-section-title">{translate(locale, 'ui.preferences.theme')}</h3>
                <p className="tr-text-caption mt-1">{translate(locale, 'ui.preferences.chooseLightDarkAppearance')}</p>
              </div>
              <button
                type="button"
                aria-label={translate(locale, 'ui.preferences.theme')}
                aria-pressed={theme === 'dark'}
                onClick={toggleTheme}
                className={`tr-preference-control inline-flex min-h-10 w-fit items-center gap-2 px-4 py-2 font-semibold ${theme === 'dark' ? 'border-slate-700 bg-slate-800 text-amber-300 hover:bg-slate-700' : 'border-slate-300 bg-slate-100 text-slate-700 hover:bg-slate-200'}`}
              >
                <span aria-hidden="true">{theme === 'dark' ? '☾' : '☼'}</span>
                <span>
                  {theme === 'dark'
                    ? translate(locale, 'ui.preferences.dark')
                    : translate(locale, 'ui.preferences.light')}
                </span>
              </button>
            </article>

            <article className="tr-settings-card tr-surface-panel">
              <div>
                <h3 className="tr-section-title">{translate(locale, 'ui.preferences.language')}</h3>
                <p className="tr-text-caption mt-1">
                  {translate(locale, 'ui.preferences.changeInterfaceLanguagePreference')}
                </p>
              </div>
              <select
                aria-label={translate(locale, 'ui.preferences.language')}
                aria-describedby="language-preference-storage"
                title={preferenceStorageNotice(locale)}
                value={locale}
                onChange={event => setLocale(event.target.value as 'tr' | 'en')}
                className={`tr-preference-control min-h-10 w-full max-w-sm px-4 py-2.5 font-semibold ${theme === 'dark' ? 'bg-slate-800 text-white border-slate-700' : 'bg-white text-slate-700 border-slate-300'}`}
              >
                <option value="tr">Türkçe</option>
                <option value="en">English</option>
              </select>
              <p id="language-preference-storage" className="tr-text-caption">
                {preferenceStorageNotice(locale)}
              </p>
            </article>
          </div>
        </section>

        <section className="tr-settings-section" aria-labelledby="notification-settings-title">
          <div className="tr-settings-section-heading">
            <div>
              <h2 id="notification-settings-title" className="tr-section-title">
                {translate(locale, 'ui.preferences.notifications')}
              </h2>
              <p className="tr-text-caption">{translate(locale, 'ui.preferences.notificationsDescription')}</p>
            </div>
          </div>
          <div className="tr-settings-grid tr-settings-grid-single">
            <article className="tr-settings-card tr-surface-panel">
              <div>
                <h3 className="tr-section-title">{translate(locale, 'ui.preferences.inAppPopups')}</h3>
                <p id="pref-in-app" className="tr-text-caption">
                  {translate(locale, 'ui.preferences.inAppPopupsDescription')}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <PreferenceSwitch
                  checked={notificationPreferences.inApp}
                  label={translate(locale, 'ui.preferences.inAppPopups')}
                  describedBy="pref-in-app"
                  onChange={() => toggle('inApp')}
                />
                <span className="tr-text-secondary text-sm font-medium">
                  {stateLabel(notificationPreferences.inApp)}
                </span>
              </div>
            </article>
            <article className="tr-settings-card tr-surface-panel">
              <div>
                <h3 className="tr-section-title">{translate(locale, 'ui.preferences.desktopNotifications')}</h3>
                <p id="pref-desktop" className="tr-text-caption">
                  {translate(locale, 'ui.preferences.desktopNotificationsDescription')}
                </p>
                {desktopPermission === 'denied' && (
                  <p role="status" className="tr-text-caption mt-1 text-amber-700 dark:text-amber-300">
                    {translate(locale, 'ui.preferences.desktopPermissionDenied')}
                  </p>
                )}
                {desktopPermission === 'unsupported' && (
                  <p role="status" className="tr-text-caption mt-1">
                    {translate(locale, 'ui.preferences.desktopUnsupported')}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-3">
                <PreferenceSwitch
                  checked={desktopOn}
                  label={translate(locale, 'ui.preferences.desktopNotifications')}
                  describedBy="pref-desktop"
                  disabled={desktopPermission === 'denied' || desktopPermission === 'unsupported'}
                  onChange={() => void toggleDesktop()}
                />
                <span className="tr-text-secondary text-sm font-medium">{stateLabel(desktopOn)}</span>
              </div>
            </article>
            <article className="tr-settings-card tr-surface-panel">
              <div>
                <h3 className="tr-section-title">{translate(locale, 'ui.preferences.chatPreviews')}</h3>
                <p id="pref-chat" className="tr-text-caption">
                  {translate(locale, 'ui.preferences.chatPreviewsDescription')}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <PreferenceSwitch
                  checked={notificationPreferences.chatPreviews}
                  label={translate(locale, 'ui.preferences.chatPreviews')}
                  describedBy="pref-chat"
                  onChange={() => toggle('chatPreviews')}
                />
                <span className="tr-text-secondary text-sm font-medium">
                  {stateLabel(notificationPreferences.chatPreviews)}
                </span>
              </div>
            </article>
          </div>
        </section>

        <section className="tr-settings-section" aria-labelledby="workflow-settings-title">
          <div className="tr-settings-section-heading">
            <div>
              <h2 id="workflow-settings-title" className="tr-section-title">
                {translate(locale, 'ui.preferences.taskWorkflow')}
              </h2>
              <p className="tr-text-caption">{translate(locale, 'ui.preferences.controlHowTaskActions')}</p>
            </div>
          </div>
          <div className="tr-settings-grid tr-settings-grid-single">
            <article className="tr-settings-card tr-surface-panel">
              <div>
                <h3 className="tr-section-title">{translate(locale, 'ui.preferences.askBranchWhenStarting')}</h3>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  aria-label={translate(locale, 'ui.preferences.gitlabBranchPromptPreference')}
                  aria-describedby="branch-preference-storage"
                  title={preferenceStorageNotice(locale)}
                  aria-pressed={createBranchFirst}
                  onClick={updateBranchPreference}
                  className={`relative inline-flex h-7 w-14 shrink-0 rounded-full border transition-colors duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 ${createBranchFirst ? 'border-blue-600 bg-blue-600' : 'border-slate-300 bg-slate-200 dark:border-slate-600 dark:bg-slate-700'}`}
                >
                  <span
                    aria-hidden="true"
                    className={`absolute top-0.5 inline-block h-6 w-6 rounded-full bg-white shadow transition-transform duration-200 dark:bg-slate-200 ${createBranchFirst ? 'translate-x-7' : 'translate-x-0'}`}
                  />
                </button>
                <span className="tr-text-secondary text-sm font-medium">
                  {createBranchFirst
                    ? translate(locale, 'ui.preferences.enabled')
                    : translate(locale, 'ui.preferences.disabled')}
                </span>
              </div>
              <p id="branch-preference-storage" className="tr-text-caption">
                {preferenceStorageNotice(locale)}
              </p>
            </article>
          </div>
        </section>
      </div>
    </div>
  );
};

export default Preferences;
