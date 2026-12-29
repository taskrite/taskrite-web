import AuthenticatedImage from '@/components/ui/AuthenticatedImage';
import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import NotificationBell from '@/features/notifications/components/NotificationBell';
import { useProduct } from '@/context/ProductContext';
import { useTheme } from '@/context/ThemeContext';
import { useI18n } from '@/context/LanguageContext';
import { preferenceStorageNotice } from '@/lib/browser/cookies';
import { useSidebarCollapse } from '@/context/SidebarContext';
import { useWorkspaceExperience } from '@/context/WorkspaceExperienceContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { getNextLocale } from '@/i18n';
import taskrite from '@/assets/images/taskritelogo.png';
import taskriteDark from '@/assets/images/taskritelogo-dark.png';
import taskriteLight from '@/assets/images/taskritelogo-light.png';
import { ThemeToggleIcon } from '@/components/icons/SidebarIcon';
import { EnterpriseButton } from '@/components/ui/EnterpriseButton';
import { canOfferTaskCreation, createTaskHref } from '@/features/task-management/utils/editor/createTaskIntent';
import { ProfileMenu } from './ProfileMenu';
import { QuickTaskDialog } from '@/features/task-management/components/editor/QuickTaskDialog';

export default function TopNavigation({
  mobileSidebarOpen,
  onMenuOpen,
  onSearchOpen,
}: {
  mobileSidebarOpen: boolean;
  onMenuOpen: () => void;
  onSearchOpen: () => void;
}) {
  const { theme, toggleTheme } = useTheme();
  const { locale, setLocale, t } = useI18n();
  const { currentProductId } = useProduct();
  const { isCollapsed } = useSidebarCollapse();
  const { isRestrictedSupportUser, authorizationStatus, productRoleName } = useWorkspaceExperience();
  const navigate = useNavigate();
  const location = useLocation();
  const [quickTaskOpen, setQuickTaskOpen] = React.useState(false);
  const workspace = getWorkspaceStyles(theme);
  const isDark = theme === 'dark';
  const logo = isCollapsed ? taskrite : isDark ? taskriteLight : taskriteDark;
  const mobileMenuTriggerRef = React.useRef<HTMLButtonElement | null>(null);
  const wasMobileMenuOpen = React.useRef(false);

  const iconButtonClass = `tr-shell-icon-button inline-flex h-8 w-8 items-center justify-center border text-sm transition-colors sm:h-9 sm:w-9 ${workspace.buttonSecondary}`;

  React.useEffect(() => {
    if (wasMobileMenuOpen.current && !mobileSidebarOpen) mobileMenuTriggerRef.current?.focus();
    wasMobileMenuOpen.current = mobileSidebarOpen;
  }, [mobileSidebarOpen]);

  const newTaskLabel = locale === 'tr' ? 'Yeni görev' : 'New task';
  const startNewTask = () => {
    if (!currentProductId) return;
    // On the board the full form opens in place; elsewhere a quick dialog keeps the person on their page.
    if (location.pathname.startsWith('/crm/task-management')) navigate(createTaskHref(currentProductId));
    else setQuickTaskOpen(true);
  };

  return (
    <header className="nav-shell navigation-header fixed inset-x-0 top-0 z-50 h-14 border-b">
      <div className="navigation-header-layout flex h-full min-w-0 items-center gap-2 px-2 sm:px-4">
        <div className="navigation-header-brand flex h-full min-w-0 items-center gap-2">
          <button
            ref={mobileMenuTriggerRef}
            type="button"
            onClick={onMenuOpen}
            className={`${iconButtonClass} md:hidden`}
            aria-label={t('topNavigation.openNavigation')}
            aria-expanded={mobileSidebarOpen}
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M4 6h16" />
              <path d="M4 12h16" />
              <path d="M4 18h16" />
            </svg>
          </button>
          <AuthenticatedImage
            src={logo}
            alt="TaskRite"
            className="h-7 w-auto max-w-[64px] shrink-0 object-contain sm:max-w-[96px]"
          />
        </div>

        <div className="navigation-header-search hidden min-w-0 flex-1 items-center justify-center md:flex">
          {!isRestrictedSupportUser ? (
            <button
              type="button"
              onClick={onSearchOpen}
              className="flex h-9 w-full items-center gap-2 rounded-lg border px-3 text-left text-sm transition-colors border-slate-200 bg-slate-50 text-slate-500 hover:bg-white dark:border-slate-800 dark:bg-slate-900/72 dark:text-slate-400 dark:hover:bg-slate-900"
            >
              <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="11" cy="11" r="6" />
                <path d="m21 21-4.35-4.35" />
              </svg>
              <span className="min-w-0 flex-1 truncate">{t('topNavigation.searchPlaceholder')}</span>
              <span className="rounded px-1.5 py-0.5 text-[11px] font-semibold bg-white text-slate-500 ring-1 ring-slate-200 dark:bg-slate-800 dark:text-slate-500 dark:ring-0">
                Ctrl K
              </span>
            </button>
          ) : null}
        </div>

        <div className="navigation-header-actions ml-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
          {!isRestrictedSupportUser && canOfferTaskCreation(authorizationStatus, productRoleName, currentProductId) && (
            <EnterpriseButton
              variant="primary"
              size="compact"
              theme={theme}
              aria-label={newTaskLabel}
              title={newTaskLabel}
              onClick={startNewTask}
              className="min-h-9 px-2 sm:px-3"
            >
              <span aria-hidden="true" className="text-base leading-none">
                +
              </span>
              <span className="sr-only sm:not-sr-only">{newTaskLabel}</span>
            </EnterpriseButton>
          )}
          {quickTaskOpen && currentProductId ? (
            <QuickTaskDialog productId={currentProductId} locale={locale} onClose={() => setQuickTaskOpen(false)} />
          ) : null}
          {!isRestrictedSupportUser && (
            <button
              type="button"
              onClick={onSearchOpen}
              className={`${iconButtonClass} md:hidden`}
              aria-label={t('topNavigation.search')}
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="11" cy="11" r="6" />
                <path d="m21 21-4.35-4.35" />
              </svg>
            </button>
          )}
          <NotificationBell />
          <button
            type="button"
            onClick={toggleTheme}
            className={iconButtonClass}
            aria-label={t('topNavigation.toggleTheme')}
            title={t('topNavigation.toggleTheme')}
            aria-pressed={isDark}
          >
            <ThemeToggleIcon theme={theme} />
          </button>
          <button
            type="button"
            aria-label={t('topNavigation.languageToggle')}
            title={preferenceStorageNotice(locale)}
            onClick={() => setLocale(getNextLocale(locale))}
            className={`${iconButtonClass} hidden px-2.5 text-xs font-semibold sm:inline-flex`}
          >
            {locale.toUpperCase()}
          </button>
          <ProfileMenu />
        </div>
      </div>
    </header>
  );
}
