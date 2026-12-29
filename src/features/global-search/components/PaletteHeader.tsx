import React from 'react';
import { useI18n } from '@/context/LanguageContext';
import { useProduct } from '@/context/ProductContext';
import { useTheme } from '@/context/ThemeContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { translate } from '@/i18n';
import type { PaletteSearch } from '../hooks/usePaletteSearch';
import type { PaletteItem } from '../utils/paletteState';
import { paletteOptionId } from './PaletteOptions';
import { ROW_TONE } from './rowTone';

const MAX_QUERY_LENGTH = 200;

type PaletteHeaderProps = {
  title: string;
  listId: string;
  inputRef: React.RefObject<HTMLInputElement | null>;
  search: PaletteSearch;
  onOpen: (item: PaletteItem) => void;
  onClose: () => void;
  choosingProject: boolean;
  onToggleProjectChoice: () => void;
};

/** The search field, which also drives the result list by keyboard, and the project that is searched. */
export function PaletteHeader({
  title,
  listId,
  inputRef,
  search,
  onOpen,
  onClose,
  choosingProject,
  onToggleProjectChoice,
}: PaletteHeaderProps) {
  const { theme } = useTheme();
  const { locale } = useI18n();
  const { currentProduct } = useProduct();
  const workspace = getWorkspaceStyles(theme);
  const { items, activeItem } = search;
  const placeholder = translate(locale, 'ui.globalSearch.searchTasksTicketsTodos');

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    // While an input method composes a character, arrows and Enter belong to it.
    if (event.nativeEvent.isComposing || !items.length) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      search.moveSelection(event.key === 'ArrowDown' ? 1 : -1);
    } else if (event.key === 'Enter' && activeItem) {
      event.preventDefault();
      onOpen(activeItem);
    }
  };

  return (
    <header className={`shrink-0 border-b p-4 sm:px-5 ${workspace.border}`}>
      <div className="flex items-center justify-between gap-3">
        <h1 className={`text-xs font-semibold ${workspace.textSecondary}`}>{title}</h1>
        <button
          type="button"
          onClick={onClose}
          aria-label={translate(locale, 'ui.globalSearch.close')}
          className={`rounded-md px-2 py-1 text-xs ${workspace.textSecondary} ${ROW_TONE}`}
        >
          Esc <span aria-hidden="true">×</span>
        </button>
      </div>
      <input
        ref={inputRef}
        autoFocus
        data-autofocus
        maxLength={MAX_QUERY_LENGTH}
        type="search"
        role="combobox"
        aria-label={placeholder}
        aria-autocomplete="list"
        aria-expanded={items.length > 0}
        aria-controls={items.length ? listId : undefined}
        aria-activedescendant={activeItem ? paletteOptionId(listId, activeItem) : undefined}
        placeholder={placeholder}
        value={search.state.query}
        onKeyDown={onKeyDown}
        onChange={event => search.changeQuery(event.target.value)}
        className="mt-2 h-11 w-full rounded-lg border px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500"
      />
      <div className="mt-2 flex items-center justify-between gap-3">
        <p className={`truncate text-xs ${workspace.textMuted}`}>
          {currentProduct || translate(locale, 'ui.globalSearch.chooseProject')}
        </p>
        <button
          type="button"
          onClick={onToggleProjectChoice}
          aria-expanded={choosingProject}
          className={`shrink-0 rounded px-1 text-xs ${workspace.textSecondary} ${ROW_TONE}`}
        >
          {translate(locale, choosingProject ? 'ui.globalSearch.back' : 'ui.globalSearch.changeProject')}
        </button>
      </div>
    </header>
  );
}
