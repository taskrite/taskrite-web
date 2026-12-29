import React from 'react';
import { useNavigate } from 'react-router-dom';
import AuthenticatedImage from '@/components/ui/AuthenticatedImage';
import { useAuth } from '@/context/AuthContext';
import { useI18n } from '@/context/LanguageContext';
import { useTheme } from '@/context/ThemeContext';
import { useWorkspaceExperience } from '@/context/WorkspaceExperienceContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { AvailabilityDot } from '@/features/group-chat/components/presence/AvailabilityDot';
import { AvailabilitySelector } from '@/features/group-chat/components/presence/AvailabilitySelector';
import { getNextLocale } from '@/i18n';
import { preferenceStorageNotice } from '@/lib/browser/cookies';
import { useMembershipLabel } from './useMembershipLabel';
import { useProfileSummary } from './useProfileSummary';

/** The menu item a navigation key moves to, or null when the key does not move the focus. */
function nextMenuIndex(key: string, index: number, count: number): number | null {
  switch (key) {
    case 'Home':
      return 0;
    case 'End':
      return count - 1;
    case 'ArrowDown':
      return (index + 1) % count;
    case 'ArrowUp':
      return (index - 1 + count) % count;
    default:
      return null;
  }
}

/** Focuses the first item when the menu opens and closes it on Escape or a press outside. */
function useMenuInteractions(open: boolean, close: () => void) {
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const triggerRef = React.useRef<HTMLButtonElement | null>(null);
  const itemsRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    if (!open) return;
    const menuItems = () =>
      Array.from(itemsRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') || []);

    const handlePointerDown = (event: MouseEvent) => {
      if (event.target instanceof Node && containerRef.current?.contains(event.target)) return;
      close();
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        close();
        triggerRef.current?.focus();
        return;
      }
      const items = menuItems();
      const next = nextMenuIndex(event.key, items.indexOf(document.activeElement as HTMLButtonElement), items.length);
      if (next === null || !items.length) return;
      event.preventDefault();
      items[next].focus();
    };

    menuItems()[0]?.focus();
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [close, open]);

  return { containerRef, triggerRef, itemsRef };
}

function initialsOf(name: string) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(part => part[0])
    .join('');
  return initials.toUpperCase() || 'U';
}

/** The avatar button of the top bar with the menu for status, profile pages and sign-out. */
export function ProfileMenu() {
  const { user, logout } = useAuth();
  const { theme } = useTheme();
  const { locale, setLocale, t } = useI18n();
  const { canAccessBilling } = useWorkspaceExperience();
  const navigate = useNavigate();
  const workspace = getWorkspaceStyles(theme);
  const membershipLabel = useMembershipLabel();
  const profile = useProfileSummary();
  const [open, setOpen] = React.useState(false);
  const close = React.useCallback(() => setOpen(false), []);
  const { containerRef, triggerRef, itemsRef } = useMenuInteractions(open, close);

  const avatarUrl = profile?.avatarUrl;
  const displayName = profile?.displayName || user?.name || user?.username || 'User';
  const displayEmail = profile?.email || user?.email || '';
  const initials = initialsOf(displayName);

  const goTo = (path: string) => {
    close();
    navigate(path);
  };
  const handleLogout = async () => {
    close();
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="relative" ref={containerRef}>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen(value => !value)}
        className="tr-shell-avatar-button relative inline-flex h-9 w-9 items-center justify-center rounded-full"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={displayName}
      >
        {avatarUrl ? (
          <AuthenticatedImage src={avatarUrl} alt="" className="h-8 w-8 rounded-full object-cover" />
        ) : (
          <span className="tr-shell-avatar inline-flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold">
            {initials}
          </span>
        )}
        <AvailabilityDot locale={locale} className="bottom-0 right-0" />
      </button>

      {open ? (
        <div
          ref={itemsRef}
          className="nav-popover absolute right-0 top-full z-[80] mt-2 w-64 max-w-[calc(100vw-16px)] overflow-hidden p-1.5"
          role="menu"
          aria-label={t('topNavigation.profile')}
        >
          <div className="flex items-center gap-3 border-b p-3 border-tr-border">
            <span className="relative shrink-0">
              {avatarUrl ? (
                <AuthenticatedImage src={avatarUrl} alt="" className="h-10 w-10 rounded-full object-cover" />
              ) : (
                <span className="tr-shell-avatar inline-flex h-10 w-10 items-center justify-center rounded-full text-sm font-bold">
                  {initials}
                </span>
              )}
              <AvailabilityDot locale={locale} className="bottom-0 right-0" />
            </span>
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold">{displayName}</div>
              <div className={`truncate text-xs ${workspace.textMuted}`}>{displayEmail || user?.username}</div>
              <span
                className="tr-shell-membership mt-1 inline-block max-w-full truncate rounded-full border px-2 text-[11px] font-semibold"
                title={membershipLabel}
              >
                {membershipLabel}
              </span>
            </div>
          </div>
          <AvailabilitySelector locale={locale} />
          <div className="pt-1.5">
            {/* On phones the language switch lives here instead of taking a slot in the crowded top bar. */}
            <button
              type="button"
              onClick={() => setLocale(getNextLocale(locale))}
              className="nav-popover-item nav-popover-mobile-only"
              role="menuitem"
              title={preferenceStorageNotice(locale)}
            >
              <span
                aria-hidden="true"
                className="inline-flex h-4 w-4 items-center justify-center text-[11px] font-bold"
              >
                {locale.toUpperCase()}
              </span>
              {t('topNavigation.languageToggle')}
            </button>
            <button type="button" onClick={() => goTo('/crm/profile')} className="nav-popover-item" role="menuitem">
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <circle cx="12" cy="8" r="4" />
                <path d="M4 21a8 8 0 0 1 16 0" />
              </svg>
              {t('topNavigation.profile')}
            </button>
            <button type="button" onClick={() => goTo('/crm/preferences')} className="nav-popover-item" role="menuitem">
              <svg
                className="h-4 w-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
              {t('topNavigation.preferences')}
            </button>
            {canAccessBilling ? (
              <button type="button" onClick={() => goTo('/crm/billing')} className="nav-popover-item" role="menuitem">
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <rect x="3" y="5" width="18" height="14" rx="2" />
                  <path d="M3 10h18" />
                </svg>
                {t('topNavigation.billing')}
              </button>
            ) : null}
            <button
              type="button"
              onClick={handleLogout}
              className="nav-popover-item border-t text-rose-600 dark:text-rose-300"
              role="menuitem"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M9 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h4M16 17l5-5-5-5M21 12H9" />
              </svg>
              {t('topNavigation.logout')}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
