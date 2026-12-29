import React, { useEffect, useId } from 'react';
import { useLocation, useNavigate, type To } from 'react-router-dom';
import { EnterpriseModal } from '@/components/layout/EnterpriseShell';
import { useAuth } from '@/context/AuthContext';
import { useI18n } from '@/context/LanguageContext';
import { useProduct } from '@/context/ProductContext';
import { useTheme } from '@/context/ThemeContext';
import { useWorkspaceExperience } from '@/context/WorkspaceExperienceContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import WorkspaceProductPicker from '@/features/accounts/components/WorkspaceProductPicker';
import { useWorkspaceAsyncScope } from '@/hooks/useAsyncScope';
import { translate } from '@/i18n';
import { useGlobalShortcuts } from '../hooks/useGlobalShortcuts';
import { usePaletteCommands } from '../hooks/usePaletteCommands';
import { usePaletteSearch } from '../hooks/usePaletteSearch';
import { useSearchDialog } from '../hooks/useSearchDialog';
import { isRecordQuery, type PaletteItem } from '../utils/paletteState';
import { resultDestination } from '../utils/resultDestination';
import { PaletteHeader } from './PaletteHeader';
import { paletteOptionId } from './PaletteOptions';
import { QuickActions } from './QuickActions';
import { SearchResults } from './SearchResults';
import { ShortcutsDialog } from './ShortcutsDialog';
import { SuggestedNavigation } from './SuggestedNavigation';
import './GlobalSearch.css';

/** The command palette (Ctrl/Cmd+K) and the app-wide keyboard shortcuts. */
export const GlobalSearch: React.FC = () => {
  const listId = useId();
  const navigate = useNavigate();
  const location = useLocation();
  const { theme } = useTheme();
  const { locale } = useI18n();
  const { user } = useAuth();
  const { currentProductId, setCurrentProduct } = useProduct();
  const { isRestrictedSupportUser, authorizationStatus } = useWorkspaceExperience();
  const scope = useWorkspaceAsyncScope();
  const workspace = getWorkspaceStyles(theme);
  const enabled = Boolean(user) && !isRestrictedSupportUser;
  const ready = authorizationStatus === 'authorized' && scope.enabled && !isRestrictedSupportUser;

  const { canCreateTask, workItems, navigationTargets, commands } = usePaletteCommands(ready);
  const dialog = useSearchDialog({ enabled, scopeKey: scope.key, authorizationStatus });
  const { isOpen, choosingProject, setChoosingProject } = dialog;
  const search = usePaletteSearch({
    active: isOpen && !choosingProject,
    ready,
    scope,
    authorizationStatus,
    commands,
  });
  const { activeItem } = search;

  useEffect(() => {
    if (isOpen && activeItem)
      document.getElementById(paletteOptionId(listId, activeItem))?.scrollIntoView?.({ block: 'nearest' });
  }, [isOpen, activeItem, listId]);

  const createTaskCommand = commands.find(command => command.id === 'create-task');
  const shortcuts = useGlobalShortcuts({
    enabled,
    searchOpen: isOpen,
    navigationTargets,
    createTaskHref: createTaskCommand?.href,
  });

  if (!enabled) return null;

  const closeSearch = () => {
    search.stop();
    dialog.close();
  };
  const navigateTo = (destination: To) => {
    closeSearch();
    navigate(destination);
  };
  const openItem = (item: PaletteItem) => {
    if (item.kind === 'command') navigateTo(item.command.href);
    else if (ready) navigateTo(resultDestination(item.result, location));
  };

  const { query } = search.state;
  const title = translate(locale, 'ui.globalSearch.globalSearchCommandCenter');
  const accessFailed = authorizationStatus === 'error' || authorizationStatus === 'unauthorized';

  const renderMain = () => {
    if (!ready)
      return (
        <p role="status" className={`py-6 text-sm ${workspace.textSecondary}`}>
          {translate(
            locale,
            accessFailed ? 'ui.globalSearch.projectAccessCouldNot' : 'ui.globalSearch.checkingProjectAccess',
          )}
        </p>
      );
    const hasCommands = search.items.some(item => item.kind === 'command');
    if (!isRecordQuery(query) && !hasCommands) return <SuggestedNavigation screens={workItems} onOpen={navigateTo} />;
    return <SearchResults listId={listId} search={search} onOpen={openItem} />;
  };

  return (
    <>
      <EnterpriseModal
        theme={theme}
        open={isOpen}
        onClose={closeSearch}
        ariaLabel={title}
        className="command-center flex !max-h-[85dvh] max-w-[820px] flex-col !overflow-hidden"
        overlayClassName="z-[9998]"
      >
        <PaletteHeader
          title={title}
          listId={listId}
          inputRef={dialog.inputRef}
          search={search}
          onOpen={openItem}
          onClose={closeSearch}
          choosingProject={choosingProject}
          onToggleProjectChoice={() => setChoosingProject(value => !value)}
        />
        {choosingProject || !currentProductId ? (
          <div className="min-h-0 overflow-y-auto p-3">
            <WorkspaceProductPicker
              onSelect={id => {
                setCurrentProduct(id);
                setChoosingProject(false);
              }}
              onCreateWorkspace={() => navigateTo('/crm/products')}
            />
          </div>
        ) : (
          <div className="grid min-h-0 flex-1 overflow-y-auto md:grid-cols-[minmax(0,1fr)_248px] md:overflow-hidden">
            <section
              className={`min-h-0 min-w-0 p-3 sm:p-4 md:overflow-y-auto md:border-r ${workspace.border}`}
              aria-label={translate(
                locale,
                isRecordQuery(query) ? 'ui.globalSearch.searchResults' : 'ui.globalSearch.suggestedNavigation',
              )}
            >
              {renderMain()}
            </section>
            <QuickActions
              productId={currentProductId}
              canCreateTask={canCreateTask}
              canCreateTicket={ready}
              onOpen={navigateTo}
            />
          </div>
        )}
        <PaletteFooter />
      </EnterpriseModal>
      <ShortcutsDialog
        open={shortcuts.listOpen}
        onClose={shortcuts.closeList}
        navigationTargets={navigationTargets}
        canCreateTask={Boolean(createTaskCommand)}
      />
    </>
  );
};

function PaletteFooter() {
  const { theme } = useTheme();
  const { locale } = useI18n();
  const workspace = getWorkspaceStyles(theme);
  return (
    <footer
      className={`flex shrink-0 flex-wrap items-center justify-between gap-2 border-t px-4 py-3 text-[11px] ${workspace.border} ${workspace.textMuted}`}
    >
      <span>
        ↑ ↓ {translate(locale, 'ui.globalSearch.navigate')} · Enter {translate(locale, 'ui.globalSearch.open')} · Tab{' '}
        {translate(locale, 'ui.globalSearch.actions')}
      </span>
      <span>? {translate(locale, 'ui.globalSearch.shortcuts')} · Ctrl / ⌘ K</span>
    </footer>
  );
}
