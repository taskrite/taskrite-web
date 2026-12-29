import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import type { SidebarItem } from './sidebarNavigation';
import { isSidebarItemActive } from './navigationPaths';
import { useI18n } from '@/context/LanguageContext';
import { useChatActivity } from '@/features/group-chat/context/ChatActivityContext';
import { useSidebarCollapse } from '@/context/SidebarContext';
import { useWorkspaceExperience } from '@/context/WorkspaceExperienceContext';
import { useProduct } from '@/context/ProductContext';
import type { SidebarSection } from './useSidebarSections';

type SidebarNavListProps = {
  sections: SidebarSection[];
  /** Tools that, when one is open, keep the collapsible tools section expanded. */
  appItems: SidebarItem[];
  mode: 'desktop' | 'mobile-overlay';
  compact: boolean;
  /** Icon-only rail tooltips; off while a popover covers the rail. */
  tooltips: boolean;
  onItemClick?: (path: string) => void;
};

const sectionNumber = (index: number) => String(index + 1).padStart(2, '0');

/** Numbered sections ("01 Work management ───") and their items; colours and the active tab live in navigationShell.css. */
export function SidebarNavList({ sections, appItems, mode, compact, tooltips, onItemClick }: SidebarNavListProps) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { t } = useI18n();
  const { unreadCount: unreadChatCount } = useChatActivity();
  const { isCollapsed } = useSidebarCollapse();
  const [showMoreTools, setShowMoreTools] = React.useState(false);

  React.useEffect(() => {
    if (!isCollapsed && appItems.some(item => isSidebarItemActive(item.path, pathname))) setShowMoreTools(true);
  }, [appItems, isCollapsed, pathname]);

  const label = (key: string) => {
    try {
      return t(`sidebar.${key}`);
    } catch {
      return key;
    }
  };

  const renderItems = (items: SidebarItem[]) =>
    items.map(item => {
      const active = isSidebarItemActive(item.path, pathname);
      const text = label(item.label);
      const chatBadgeCount = item.path === '/crm/chat' ? unreadChatCount : 0;
      return (
        <li key={item.label} className={compact ? 'w-10' : undefined}>
          <button
            type="button"
            className={`sidebar-nav-item group relative flex w-full min-h-10 items-center gap-3 overflow-hidden px-3 py-2 text-left text-sm font-medium cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-500 ${compact ? 'justify-center px-2' : ''}`}
            onClick={() => (onItemClick ? onItemClick(item.path) : navigate(item.path))}
            aria-label={chatBadgeCount > 0 ? `${text}, ${t('messages.unreadCount', { count: chatBadgeCount })}` : text}
            aria-current={active ? 'page' : undefined}
            data-tooltip={compact && tooltips ? text : undefined}
            data-tooltip-placement="right"
          >
            {active && (
              <span
                aria-hidden="true"
                className="sidebar-active-indicator absolute inset-y-2 left-0 w-[3px] rounded-r-full"
              />
            )}
            <span className="sidebar-nav-icon inline-flex h-5 w-5 flex-shrink-0 items-center justify-center">
              {item.icon}
            </span>
            {!compact && <span className="sidebar-item-label min-w-0 truncate">{text}</span>}
            {chatBadgeCount > 0 && (
              <span
                aria-hidden="true"
                className={`inline-flex min-w-5 items-center justify-center rounded-full bg-blue-600 px-1.5 text-[11px] font-bold leading-5 text-white ${compact ? 'sidebar-nav-badge absolute right-0.5 top-0.5 min-w-4 px-1 leading-4' : 'ml-auto shrink-0'}`}
              >
                {chatBadgeCount > 99 ? '99+' : chatBadgeCount}
              </span>
            )}
          </button>
        </li>
      );
    });

  const listClass = `space-y-0.5 px-2 ${compact ? 'flex flex-col items-center' : ''}`;

  return (
    <>
      {sections.map((section, index) => {
        if (section.items.length === 0) return null;
        const collapsible = section.collapsible && !compact;
        const expanded =
          !collapsible || showMoreTools || section.items.some(item => isSidebarItemActive(item.path, pathname));

        if (collapsible) {
          return (
            <div key={section.id}>
              <button
                type="button"
                onClick={() => setShowMoreTools(current => !current)}
                aria-expanded={expanded}
                aria-controls={`sidebar-${mode}-${section.id}`}
                className="sidebar-section-toggle mx-2 mt-3 flex w-[calc(100%-1rem)] items-center gap-1.5 px-1 text-left"
              >
                <span aria-hidden="true" className="sidebar-section-number">
                  {sectionNumber(index)}
                </span>
                <span>{section.title}</span>
                <span aria-hidden="true" className="sidebar-section-rule" />
                {!expanded && (
                  <span aria-hidden="true" className="sidebar-section-count">
                    {section.items.length}
                  </span>
                )}
                <svg
                  aria-hidden="true"
                  className={`h-3.5 w-3.5 shrink-0 transition-transform ${expanded ? '' : '-rotate-90'}`}
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </button>
              {expanded && (
                <ul id={`sidebar-${mode}-${section.id}`} className={`pt-1.5 ${listClass}`}>
                  {renderItems(section.items)}
                </ul>
              )}
            </div>
          );
        }

        return (
          <div key={section.id}>
            {compact && <div aria-hidden="true" className="sidebar-section-divider mx-3 my-2 border-t" />}
            {!compact && (
              <div className="sidebar-section-title flex items-center gap-1.5 px-3">
                <span aria-hidden="true" className="sidebar-section-number">
                  {sectionNumber(index)}
                </span>
                <span>{section.title}</span>
                <span aria-hidden="true" className="sidebar-section-rule" />
              </div>
            )}
            <ul className={listClass}>{renderItems(section.items)}</ul>
          </div>
        );
      })}
    </>
  );
}

/** Shown in place of the sections while product access is being verified, or when it could not be. */
export function SidebarNavigationState() {
  const { locale } = useI18n();
  const { authorizationStatus, retryAuthorization } = useWorkspaceExperience();
  const { loadError, accountsError, refreshProducts, refreshAccounts } = useProduct();
  if (authorizationStatus === 'authorized') return null;
  if (authorizationStatus === 'error' || authorizationStatus === 'unauthorized') {
    return (
      <div role="alert" className="px-3 py-3 text-xs text-slate-500 dark:text-slate-400">
        <span>{locale === 'tr' ? 'Menü erişimi doğrulanamadı.' : 'Navigation access could not be verified.'}</span>
        <button
          type="button"
          onClick={() => {
            retryAuthorization();
            if (loadError || accountsError) {
              void refreshProducts();
              void refreshAccounts();
            }
          }}
          aria-label={locale === 'tr' ? 'Menü izinlerini yeniden dene' : 'Retry navigation permissions'}
          className="mt-2 block rounded px-2 py-1 text-blue-600 dark:text-blue-300"
        >
          {locale === 'tr' ? 'Tekrar dene' : 'Retry'}
        </button>
      </div>
    );
  }
  return (
    <div
      role="status"
      aria-label={locale === 'tr' ? 'Menü izinleri yükleniyor' : 'Loading navigation permissions'}
      className="min-h-40 space-y-3 px-3 py-3"
    >
      {[0, 1, 2, 3].map(index => (
        <div
          key={index}
          aria-hidden="true"
          className="h-8 rounded bg-slate-100 motion-safe:animate-pulse dark:bg-slate-800"
        />
      ))}
    </div>
  );
}
