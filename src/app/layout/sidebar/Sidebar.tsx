import React from 'react';
import { useNavigate } from 'react-router-dom';
import { AvailabilityDot } from '@/features/group-chat/components/presence/AvailabilityDot';
import { isSaaSDeployment } from '@/config/deployment';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { useProduct } from '@/context/ProductContext';
import { useI18n } from '@/context/LanguageContext';
import { useSidebarCollapse } from '@/context/SidebarContext';
import { useMembershipLabel } from '../useMembershipLabel';
import { useProfileSummary } from '../useProfileSummary';
import { useSidebarSections } from './useSidebarSections';
import { SidebarNavList, SidebarNavigationState } from './SidebarNavList';
import { SidebarProductSwitcher } from './SidebarProductSwitcher';
import { AppearanceControls, MobileProfileMenu, ProfileAvatar } from './MobileProfileMenu';
import taskriteDark from '@/assets/images/taskritelogo-dark.png';
import taskriteLight from '@/assets/images/taskritelogo-light.png';

type SidebarProps = {
  mode?: 'desktop' | 'mobile-overlay';
  open?: boolean;
  onClose?: () => void;
};

/** Moves the focus from the last control to the first and back, so Tab never leaves the open drawer. */
function keepFocusInside(dialog: HTMLElement | null, event: KeyboardEvent) {
  const focusable = dialog?.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], input:not([disabled])');
  if (!focusable?.length) return;
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  const leaving = event.shiftKey ? first : last;
  if (document.activeElement !== leaving) return;
  event.preventDefault();
  (event.shiftKey ? last : first).focus();
}

/** The navigation shell: a fixed rail on desktop, a modal drawer on phones. Sections, switcher and menus live in ./sidebar. */
const Sidebar: React.FC<SidebarProps> = ({ mode = 'desktop', open = false, onClose }) => {
  const { user } = useAuth();
  const { theme } = useTheme();
  const { locale, t } = useI18n();
  const navigate = useNavigate();
  const { products } = useProduct();
  const { isCollapsed, setIsCollapsed } = useSidebarCollapse();
  const { sections, appItems } = useSidebarSections();
  const profile = useProfileSummary();
  const compact = mode === 'desktop' && isCollapsed;
  const showProductSwitcherSlot = isSaaSDeployment || products.length > 0;

  const [showProductSwitcher, setShowProductSwitcher] = React.useState(false);
  const productButtonRef = React.useRef<HTMLButtonElement | null>(null);
  const [showProfileMenu, setShowProfileMenu] = React.useState(false);
  const [profileButtonRef, setProfileButtonRef] = React.useState<HTMLElement | null>(null);
  const productSwitcherOpenRef = React.useRef(showProductSwitcher);
  productSwitcherOpenRef.current = showProductSwitcher;
  const profileMenuOpenRef = React.useRef(showProfileMenu);
  profileMenuOpenRef.current = showProfileMenu;
  const mobilePanelRef = React.useRef<HTMLDivElement | null>(null);
  const mobileDialogRef = React.useRef<HTMLDivElement | null>(null);

  const profileName = profile?.displayName || user?.username || '';
  const profileRole = profile?.role || (user?.role === 'admin' ? 'Administrator' : 'User');
  const membershipLabel = useMembershipLabel();
  const collapseLabel = t(isCollapsed ? 'topNavigation.expandSidebar' : 'topNavigation.collapseSidebar');
  const navLabel = locale === 'tr' ? 'Ana gezinme' : 'Main navigation';

  // Drawer: lock page scroll, trap focus, and let Escape close the innermost layer first.
  React.useEffect(() => {
    if (mode !== 'mobile-overlay' || !open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    mobilePanelRef.current?.querySelector<HTMLElement>('button')?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.target instanceof Node && !mobileDialogRef.current?.contains(event.target)) return;
      if (event.key === 'Escape') {
        if (productSwitcherOpenRef.current) {
          setShowProductSwitcher(false);
          productButtonRef.current?.focus();
          return;
        }
        if (profileMenuOpenRef.current) {
          setShowProfileMenu(false);
          profileButtonRef?.focus();
          return;
        }
        onClose?.();
        return;
      }
      if (event.key === 'Tab') keepFocusInside(mobileDialogRef.current, event);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [mode, open, onClose, profileButtonRef]);

  // Close the drawer's profile menu when clicking outside its trigger.
  React.useEffect(() => {
    if (!showProfileMenu) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (profileButtonRef && !profileButtonRef.contains(event.target as Node)) setShowProfileMenu(false);
    };
    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, [showProfileMenu, profileButtonRef]);

  const productSwitcher = (onNavigate?: () => void) => (
    <SidebarProductSwitcher
      mode={mode}
      compact={compact}
      open={showProductSwitcher}
      onOpenChange={setShowProductSwitcher}
      buttonRef={productButtonRef}
      portalTarget={mode === 'mobile-overlay' ? () => mobilePanelRef.current : undefined}
      onNavigate={onNavigate}
    />
  );

  if (mode === 'desktop') {
    return (
      <div className="flex h-screen">
        <div
          className={`nav-shell sidebar-surface sidebar-tabbed fixed left-0 top-14 bottom-0 z-40 flex flex-col ${compact ? 'sidebar-compact w-16' : 'w-[232px]'} pointer-events-auto`}
          style={{ transition: 'width 200ms ease' }}
        >
          {showProductSwitcherSlot && (
            <div
              className={`sidebar-product-selector product-selector shrink-0 border-b ${compact ? 'px-1 py-2' : 'px-3 py-2'}`}
              style={{ zIndex: 100, overflow: 'visible' }}
            >
              {productSwitcher()}
            </div>
          )}

          <nav aria-label={navLabel} className="flex-1 overflow-y-auto sidebar-scroll py-2 min-h-0">
            <SidebarNavigationState />
            <SidebarNavList
              sections={sections}
              appItems={appItems}
              mode={mode}
              compact={compact}
              tooltips={!showProductSwitcher && !showProfileMenu}
            />
          </nav>

          <div
            className={`sidebar-footer flex shrink-0 gap-1 border-t px-2 py-2 ${compact ? 'flex-col items-center' : 'items-center'}`}
          >
            <button
              type="button"
              onClick={() => setIsCollapsed(!isCollapsed)}
              aria-label={collapseLabel}
              title={collapseLabel}
              className="sidebar-footer-action flex h-9 w-10 shrink-0 items-center justify-center rounded-lg"
            >
              <svg
                aria-hidden="true"
                focusable="false"
                width={18}
                height={18}
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.8}
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d={isCollapsed ? 'M3 4h18v16H3zM9 4v16M14 10l2 2-2 2' : 'M3 4h18v16H3zM9 4v16M16 10l-2 2 2 2'} />
              </svg>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={mobileDialogRef}
      className="nav-shell fixed inset-0 z-50"
      role="dialog"
      aria-modal="true"
      aria-label={locale === 'tr' ? 'Gezinme menüsü' : 'Navigation menu'}
    >
      <div className="absolute inset-0 bg-black/50" role="presentation" onClick={onClose} />
      <div
        ref={mobilePanelRef}
        className="sidebar-surface absolute left-0 top-0 flex h-full w-72 max-w-[90vw] flex-col border-r"
      >
        <div className="sidebar-mobile-brand flex flex-shrink-0 items-center justify-between border-b px-4 py-4">
          <img
            src={theme === 'dark' ? taskriteLight : taskriteDark}
            alt="TaskRite"
            className="h-7 w-auto max-w-[140px] object-contain"
          />
          <button
            onClick={onClose}
            className={`p-2 rounded-lg transition-colors ${theme === 'dark' ? 'text-slate-400 hover:text-slate-200 hover:bg-slate-700/60' : 'text-slate-500 hover:text-slate-700 hover:bg-blue-100/60'}`}
            aria-label={locale === 'tr' ? 'Kapat' : 'Close navigation'}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className="w-5 h-5"
            >
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        {showProductSwitcherSlot && (
          <div
            className={`px-4 py-3 border-b flex-shrink-0 ${theme === 'dark' ? 'border-slate-700/40 bg-slate-900/35' : 'border-blue-200/40 bg-white/70'}`}
          >
            <label className="block text-[11px] font-bold uppercase tracking-[0.18em] mb-2 text-slate-500">
              {t('sidebar.product')}
            </label>
            {productSwitcher(onClose)}
          </div>
        )}

        <nav aria-label={navLabel} className="flex-1 overflow-y-auto sidebar-scroll py-2 min-h-0">
          <SidebarNavigationState />
          <SidebarNavList
            sections={sections}
            appItems={appItems}
            mode={mode}
            compact={false}
            tooltips={false}
            onItemClick={path => {
              navigate(path);
              onClose?.();
            }}
          />
        </nav>

        <div className="sidebar-mobile-footer flex-shrink-0 border-t">
          <AppearanceControls />
          {user && (
            <button
              type="button"
              ref={setProfileButtonRef}
              className="sidebar-footer-action mt-2 w-full border-t px-4 py-3 text-left"
              onClick={() => setShowProfileMenu(!showProfileMenu)}
              aria-expanded={showProfileMenu}
              aria-label={profileName}
            >
              <div className="flex items-center gap-3">
                <span className="relative shrink-0">
                  <ProfileAvatar
                    url={profile?.avatarUrl}
                    alt={user?.username || 'Profile'}
                    className="tr-shell-avatar w-9 h-9 rounded-full text-sm"
                  />
                  <AvailabilityDot locale={locale} className="bottom-0 right-0" />
                </span>
                <div className="flex-1 min-w-0">
                  <div className="truncate text-sm font-semibold">{profileName}</div>
                  <div className="truncate text-xs text-tr-text-tertiary" title={membershipLabel}>
                    {membershipLabel}
                  </div>
                </div>
                <svg
                  aria-hidden="true"
                  focusable="false"
                  width={16}
                  height={16}
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="shrink-0 text-tr-text-tertiary"
                >
                  <path d="m7 15 5 5 5-5M7 9l5-5 5 5" />
                </svg>
              </div>
            </button>
          )}
        </div>
      </div>

      {showProfileMenu && user && (
        <MobileProfileMenu
          name={profileName}
          role={profileRole}
          avatarUrl={profile?.avatarUrl}
          onDismiss={() => setShowProfileMenu(false)}
          onNavigated={onClose}
        />
      )}
    </div>
  );
};

export default Sidebar;
