import React from 'react';
import CloseRounded from '@/components/icons/material/CloseRounded';
import KeyboardArrowDownRounded from '@/components/icons/material/KeyboardArrowDownRounded';
import KeyboardArrowUpRounded from '@/components/icons/material/KeyboardArrowUpRounded';
import SearchRounded from '@/components/icons/material/SearchRounded';
import { translate, type Locale } from '@/i18n';
import type { ChatServerSearch } from '../../hooks/useChatServerSearch';
import type { ChatUserSummary } from '../../types';
import type { ChatSearchScope } from '../../utils/search/chatServerSearch';
import { SearchFilters } from './SearchFilters';
import { MenuOption, ScopeMenu } from './SearchMenus';

type Props = {
  search: ChatServerSearch;
  locale: Locale;
  /** "# web-ekibi" or a person's name: what the conversation scope covers. */
  conversationLabel: string;
  canSearchAll: boolean;
  people: ChatUserSummary[];
  onStep: (delta: 1 | -1) => void;
  onClose: () => void;
};

const SCOPES: ChatSearchScope[] = ['conversation', 'all'];

/** Replaces the conversation header while searching: scope, query, result stepper, then the filters. */
export function ChatSearchBar({ search, locale, conversationLabel, canSearchAll, people, onStep, onClose }: Props) {
  const t = (key: string, values?: Record<string, string | number>) => translate(locale, `chatSearch.${key}`, values);
  const input = React.useRef<HTMLInputElement>(null);
  React.useEffect(() => {
    input.current?.focus();
  }, []);

  const count = search.results.length;
  const position = count ? Math.min(search.activeIndex, count - 1) + 1 : 0;
  const scopeLabel = (scope: ChatSearchScope) =>
    scope === 'conversation' ? t('scopeIn', { name: conversationLabel }) : t('scopeAll');

  const handleQueryKey = (event: React.KeyboardEvent<HTMLInputElement>) => {
    const actions: Record<string, () => void> = {
      Escape: onClose,
      Enter: () => onStep(event.shiftKey ? -1 : 1),
      ArrowDown: () => onStep(1),
      ArrowUp: () => onStep(-1),
    };
    const action = actions[event.key];
    if (!action) return;
    event.preventDefault();
    action();
  };

  return (
    <div className="chat-search-head" role="search" aria-label={t('label')}>
      <div className="chat-search-row">
        <SearchRounded fontSize="small" className="chat-search-row-icon" aria-hidden="true" />
        <ScopeMenu label={scopeLabel(search.scope)} disabled={!canSearchAll}>
          {close =>
            SCOPES.map(scope => (
              <MenuOption
                key={scope}
                checked={search.scope === scope}
                onSelect={() => {
                  search.setScope(scope);
                  close();
                  input.current?.focus();
                }}
              >
                {scopeLabel(scope)}
              </MenuOption>
            ))
          }
        </ScopeMenu>
        <input
          ref={input}
          type="search"
          value={search.query}
          onChange={event => search.setQuery(event.target.value)}
          onKeyDown={handleQueryKey}
          placeholder={t('placeholder')}
          aria-label={t('label')}
          aria-controls="chat-search-results"
          className="chat-search-query"
        />
        {search.query && (
          <button
            type="button"
            className="chat-search-icon-button"
            aria-label={t('clear')}
            title={t('clear')}
            onClick={() => {
              search.setQuery('');
              input.current?.focus();
            }}
          >
            <CloseRounded fontSize="inherit" />
          </button>
        )}
        <span className="chat-search-position" aria-live="polite">
          {search.loading ? t('searching') : `${position} / ${count}`}
        </span>
        <button
          type="button"
          className="chat-search-icon-button"
          aria-label={t('previous')}
          title={t('previous')}
          disabled={!count}
          onClick={() => onStep(-1)}
        >
          <KeyboardArrowUpRounded fontSize="small" />
        </button>
        <button
          type="button"
          className="chat-search-icon-button"
          aria-label={t('next')}
          title={t('next')}
          disabled={!count}
          onClick={() => onStep(1)}
        >
          <KeyboardArrowDownRounded fontSize="small" />
        </button>
        <button type="button" className="chat-search-close" onClick={onClose}>
          {t('close')} <kbd>Esc</kbd>
        </button>
      </div>
      <SearchFilters filters={search.filters} locale={locale} updateFilters={search.updateFilters} people={people} />
    </div>
  );
}
