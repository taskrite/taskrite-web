import React from 'react';
import { useNavigate } from 'react-router-dom';
import AuthenticatedImage from '@/components/ui/AuthenticatedImage';
import { ThemeToggleIcon } from '@/components/icons/SidebarIcon';
import { AvailabilitySelector } from '@/features/group-chat/components/presence/AvailabilitySelector';
import { getNextLocale, translate } from '@/i18n';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { useI18n } from '@/context/LanguageContext';
import { useWorkspaceExperience } from '@/context/WorkspaceExperienceContext';
import { preferenceStorageNotice } from '@/lib/browser/cookies';

/** The signed-in person's photo, or a person glyph on the given background. */
export function ProfileAvatar({ url, alt, className }: { url?: string; alt: string; className: string }) {
  if (url) {
    return (
      <AuthenticatedImage
        src={url}
        alt={alt}
        className={`${className
          .replace(/\bbg-[^\s]+/g, '')
          .replace(/\bborder(?:-[^\s]+)?/g, '')
          .replace(/\bshadow-[^\s]+/g, '')
          .replace(/\btext-[^\s]+/g, '')} object-contain opacity-100 mix-blend-normal filter-none`}
      />
    );
  }
  return (
    <div className={`${className} flex items-center justify-center`}>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        className="w-5 h-5"
      >
        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
        <circle cx="12" cy="7" r="4" />
      </svg>
    </div>
  );
}

/** Theme and language as two segmented controls, so the current choice is always visible. */
export function AppearanceControls() {
  const { theme, toggleTheme } = useTheme();
  const { locale, setLocale } = useI18n();
  return (
    <div className="flex items-center gap-2 px-3 pt-3">
      <div role="group" aria-label={locale === 'tr' ? 'Tema' : 'Theme'} className="sidebar-segmented flex flex-1">
        {(['light', 'dark'] as const).map(option => (
          <button
            key={option}
            type="button"
            aria-pressed={theme === option}
            onClick={() => {
              if (theme !== option) toggleTheme();
            }}
            aria-label={
              option === 'dark'
                ? translate(locale, 'ui.sidebar.switchDarkMode2')
                : translate(locale, 'ui.sidebar.switchLightMode2')
            }
            className="sidebar-segment flex flex-1 items-center justify-center gap-1.5"
          >
            <ThemeToggleIcon filled={option === 'dark' ? 'half' : 'none'} />
            <span aria-hidden="true">
              {option === 'dark' ? (locale === 'tr' ? 'Koyu' : 'Dark') : locale === 'tr' ? 'Açık' : 'Light'}
            </span>
          </button>
        ))}
      </div>
      <div
        role="group"
        aria-label={locale === 'tr' ? 'Dil' : 'Language'}
        className="sidebar-segmented flex"
        title={preferenceStorageNotice(locale)}
      >
        {(['tr', 'en'] as const).map(option => (
          <button
            key={option}
            type="button"
            aria-pressed={locale === option}
            onClick={() => {
              if (locale !== option) setLocale(getNextLocale(locale));
            }}
            aria-label={option === 'tr' ? 'Türkçe' : 'English'}
            className="sidebar-segment w-10"
          >
            {option.toUpperCase()}
          </button>
        ))}
      </div>
    </div>
  );
}

type MobileProfileMenuProps = {
  name: string;
  role: string;
  avatarUrl?: string;
  /** Closes the menu. */
  onDismiss: () => void;
  /** Closes the drawer after leaving for another page. */
  onNavigated?: () => void;
};

/** The drawer's profile menu: status, profile pages, billing when permitted, and sign-out. */
export function MobileProfileMenu({ name, role, avatarUrl, onDismiss, onNavigated }: MobileProfileMenuProps) {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { theme } = useTheme();
  const { locale, t } = useI18n();
  const { canAccessBilling } = useWorkspaceExperience();
  const itemClass = `w-full px-4 py-2.5 text-sm font-medium text-left transition-colors flex items-center gap-3 ${theme === 'dark' ? 'text-slate-300 hover:bg-slate-700/50' : 'text-blue-700 hover:bg-blue-50/60'}`;
  const go = (path: string) => {
    onDismiss();
    navigate(path);
    onNavigated?.();
  };

  return (
    <div
      className={`nav-popover absolute bottom-20 left-4 z-50 overflow-hidden ${theme === 'dark' ? 'bg-slate-800' : 'bg-white'}`}
      style={{ width: 'min(256px, calc(90vw - 32px))' }}
    >
      <div className={`px-4 py-3 border-b ${theme === 'dark' ? 'border-slate-700/50' : 'border-blue-100/50'}`}>
        <div className="flex items-center gap-3">
          <ProfileAvatar
            url={avatarUrl}
            alt={user?.username || 'Profile'}
            className="w-10 h-10 rounded-lg text-white text-base bg-emerald-600"
          />
          <div className="flex-1 min-w-0">
            <p className={`text-sm font-bold truncate ${theme === 'dark' ? 'text-slate-100' : 'text-slate-900'}`}>
              {name}
            </p>
            <p className="text-xs text-slate-400">{role || '-'}</p>
          </div>
        </div>
      </div>
      <div className="py-2">
        <AvailabilitySelector locale={locale} />
        <button onClick={() => go('/crm/profile')} className={itemClass}>
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            className="w-4 h-4"
          >
            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
            <circle cx="12" cy="7" r="4" />
          </svg>
          <span>{t('topNavigation.profile')}</span>
        </button>
        <button onClick={() => go('/crm/preferences')} className={itemClass}>
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            className="w-4 h-4"
          >
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 8 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 5 15.4a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 5 8.6a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 8 5.6a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09A1.65 1.65 0 0 0 16 5.6a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09A1.65 1.65 0 0 0 19.4 15z" />
          </svg>
          <span>{locale === 'tr' ? 'Tercihler' : 'Preferences'}</span>
        </button>
        {canAccessBilling && (
          <button onClick={() => go('/crm/billing')} className={itemClass}>
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="w-4 h-4"
            >
              <rect x="3" y="5" width="18" height="14" rx="2" />
              <path d="M3 10h18" />
              <path d="M7 15h3" />
              <path d="M14 15h3" />
            </svg>
            <span>{t('sidebar.billing')}</span>
          </button>
        )}
        <button
          onClick={async () => {
            onDismiss();
            await logout();
            navigate('/login', { replace: true });
            onNavigated?.();
          }}
          className={`w-full px-4 py-2.5 text-sm font-medium text-left transition-colors flex items-center gap-3 ${theme === 'dark' ? 'text-red-400 hover:bg-red-900/30' : 'text-red-600 hover:bg-red-50/60'}`}
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            className="w-4 h-4"
          >
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l4-4m0 0l-4-4m4 4H9" />
          </svg>
          <span>{t('topNavigation.logout')}</span>
        </button>
      </div>
    </div>
  );
}
