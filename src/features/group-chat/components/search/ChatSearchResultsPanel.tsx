import React from 'react';
import clsx from 'clsx';
import CloseRounded from '@/components/icons/material/CloseRounded';
import UserAvatar from '@/components/ui/UserAvatar';
import { translate, type Locale } from '@/i18n';
import { displayNameOf } from '../../utils/chatUserUtils';
import { compactStamp, DAY_BUCKET_KEY, dayBucket, type DayBucket } from '../../utils/chatDates';
import { snippetAround } from '../../utils/search/messageSearch';
import { parseSearchQuery, type ChatSearchKind, type ChatSearchResult } from '../../utils/search/chatServerSearch';
import type { ChatServerSearch } from '../../hooks/useChatServerSearch';
import { HighlightedText } from './HighlightedText';

type Props = {
  search: ChatServerSearch;
  locale: Locale;
  isDark: boolean;
  currentGroupId: number | null;
  /** Plain text for a stored message (file and task embeds become their names). */
  formatPreview: (text: string) => string;
  /** Display name of the conversation a result belongs to ("# kanal" or a person). */
  conversationName: (groupId: number, fallback: string) => string;
  onOpen: (index: number) => void;
  onClose: () => void;
};

const TABS: { kind: ChatSearchKind; key: string }[] = [
  { kind: 'all', key: 'tabAll' },
  { kind: 'messages', key: 'tabMessages' },
  { kind: 'files', key: 'tabFiles' },
  { kind: 'tasks', key: 'tabTasks' },
];

/** Consecutive results that fall on the same day bucket, in the order the server sent them. */
function dayRuns(results: ChatSearchResult[]) {
  const runs: { bucket: DayBucket; items: { result: ChatSearchResult; index: number }[] }[] = [];
  results.forEach((result, index) => {
    const bucket = dayBucket(result.sentAt);
    const last = runs[runs.length - 1];
    if (last && last.bucket === bucket) last.items.push({ result, index });
    else runs.push({ bucket, items: [{ result, index }] });
  });
  return runs;
}

/** The results of a search, kept open beside the conversation so you can step through them. */
export function ChatSearchResultsPanel({
  search,
  locale,
  isDark,
  currentGroupId,
  formatPreview,
  conversationName,
  onOpen,
  onClose,
}: Props) {
  const t = (key: string, values?: Record<string, string | number>) => translate(locale, `chatSearch.${key}`, values);
  const list = React.useRef<HTMLDivElement>(null);
  const needle = parseSearchQuery(search.query).text;
  const runs = React.useMemo(() => dayRuns(search.results), [search.results]);
  const tabCount = (kind: ChatSearchKind) => (kind === 'all' ? search.total : search.counts[kind]);

  React.useEffect(() => {
    list.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.scrollIntoView?.({ block: 'nearest' });
  }, [search.activeIndex]);

  return (
    <aside
      id="chat-search-results"
      aria-label={t('resultsLabel')}
      className="chat-detail-surface chat-search-panel fixed bottom-0 right-0 top-14 z-40 flex w-full max-w-[420px] flex-col border-l shadow-xl xl:static xl:z-auto xl:w-[380px] xl:flex-shrink-0 xl:shadow-none 2xl:w-[420px] border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950"
    >
      <header className="flex flex-none items-center gap-2 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-[15px] font-semibold text-tr-text-primary">
            {needle
              ? t('resultsFor', { count: search.total, query: needle })
              : t('resultCount', { count: search.total })}
          </h2>
          {search.scope === 'conversation' && (
            <button
              type="button"
              className="text-[12px] font-medium text-blue-600 hover:underline dark:text-blue-300"
              onClick={() => search.setScope('all')}
            >
              {t('searchEverywhere')}
            </button>
          )}
          {search.scope === 'all' && <p className="text-[12px] text-tr-text-tertiary">{t('scopeAll')}</p>}
        </div>
        <button
          type="button"
          className="chat-search-icon-button"
          aria-label={t('closeResults')}
          title={t('closeResults')}
          onClick={onClose}
        >
          <CloseRounded fontSize="small" />
        </button>
      </header>
      <div
        className="flex flex-none gap-1.5 border-b border-slate-200 px-4 py-2 dark:border-slate-800"
        role="tablist"
        aria-label={t('kind')}
      >
        {TABS.map(tab => (
          <button
            key={tab.kind}
            type="button"
            role="tab"
            aria-selected={search.filters.kind === tab.kind}
            className={clsx('chat-search-tab', search.filters.kind === tab.kind && 'is-active')}
            onClick={() => search.updateFilters({ kind: tab.kind })}
          >
            {t(tab.key)} <span className="chat-search-tab-count">{tabCount(tab.kind)}</span>
          </button>
        ))}
      </div>
      <div
        ref={list}
        className="min-h-0 flex-1 overflow-y-auto px-2 py-2"
        role="listbox"
        aria-label={t('resultsLabel')}
      >
        {!search.searched && !search.loading && <p className="chat-search-hint">{t('startHint')}</p>}
        {search.failed && (
          <p className="chat-search-hint" role="alert">
            {t('failed')}
          </p>
        )}
        {search.searched && !search.failed && search.results.length === 0 && !search.loading && (
          <p className="chat-search-hint">{t('noResults')}</p>
        )}
        {runs.map((run, runIndex) => (
          <div key={`${run.bucket}-${runIndex}`} role="presentation">
            <p className="chat-search-day" role="presentation">
              {translate(locale, DAY_BUCKET_KEY[run.bucket])}
            </p>
            {run.items.map(({ result, index }) => {
              const name = displayNameOf(result);
              const selected = index === search.activeIndex;
              const text = snippetAround(formatPreview(result.message), needle);
              return (
                <div
                  key={result.id}
                  id={`chat-search-result-${result.id}`}
                  role="option"
                  aria-selected={selected}
                  tabIndex={-1}
                  className={clsx('chat-search-result', selected && 'is-selected')}
                  onClick={() => onOpen(index)}
                  onKeyDown={event => {
                    if (event.key === 'Enter') onOpen(index);
                  }}
                >
                  <UserAvatar
                    displayName={name}
                    username={result.username}
                    profileImageUrl={result.avatarUrl ?? undefined}
                    size="sm"
                    isDark={isDark}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline gap-2">
                      <strong className="truncate text-[13px] font-semibold text-tr-text-primary">{name}</strong>
                      {result.kind !== 'message' && (
                        <span className="chat-search-kind">
                          {translate(locale, result.kind === 'file' ? 'chatPanels.kindFile' : 'chatPanels.kindTask')}
                        </span>
                      )}
                      <time className="ml-auto flex-none text-[11px] text-tr-text-tertiary" dateTime={result.sentAt}>
                        {compactStamp(result.sentAt, locale)}
                      </time>
                    </div>
                    <p className="chat-search-result-text">
                      <HighlightedText text={text} query={needle} />
                    </p>
                    {(search.scope === 'all' || result.groupId !== currentGroupId) && (
                      <p className="truncate text-[11px] text-tr-text-tertiary">
                        {conversationName(result.groupId, result.groupName)}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ))}
        {search.results.length > 0 && search.total > search.results.length && (
          <p className="chat-search-hint">{t('narrowHint', { count: search.results.length })}</p>
        )}
      </div>
      <footer className="flex flex-none flex-wrap gap-3 border-t border-slate-200 px-4 py-2 text-[11px] text-tr-text-tertiary dark:border-slate-800">
        <span>
          <kbd>↑</kbd> <kbd>↓</kbd> {t('keyMove')}
        </span>
        <span>
          <kbd>Enter</kbd> {t('keyOpen')}
        </span>
        <span>
          <kbd>Esc</kbd> {t('keyClose')}
        </span>
      </footer>
    </aside>
  );
}
