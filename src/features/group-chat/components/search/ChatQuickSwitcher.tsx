import React from 'react';
import clsx from 'clsx';
import API_URLS from '@/config/apiConfig';
import { translate, type Locale } from '@/i18n';
import { fetchChatSearch } from '../../api/chatSearch';
import type { ChatGroup, ChatUserSummary } from '../../types';
import { displayNameOf } from '../../utils/chatUserUtils';
import { buildSearchUrl, EMPTY_SEARCH_FILTERS, type ChatSearchResult } from '../../utils/search/chatServerSearch';
import { snippetAround } from '../../utils/search/messageSearch';
import { quickSwitcherSections, type QuickSwitcherItem } from '../../utils/search/quickSwitcher';
import { HighlightedText } from './HighlightedText';

export type { QuickSwitcherItem } from '../../utils/search/quickSwitcher';

const DEBOUNCE_MS = 250;
/** One letter would make the server scan everything for next to no gain. */
const MIN_SERVER_QUERY_LENGTH = 2;
const SNIPPET_RADIUS = 48;

type Props = {
  locale: Locale;
  productId: number | null;
  /** Opened from the list search: start with what was typed there. */
  initialQuery?: string;
  /** Conversations with the names the list shows ("# kanal" or the person). */
  conversations: { group: ChatGroup; label: string }[];
  people: ChatUserSummary[];
  formatPreview: (text: string) => string;
  onChoose: (item: QuickSwitcherItem) => void;
  onClose: () => void;
};

/** Message and file hits across the product, from the server, once typing pauses. */
function useServerHits(query: string, needle: string, productId: number | null): ChatSearchResult[] {
  const [found, setFound] = React.useState<ChatSearchResult[]>([]);
  React.useEffect(() => {
    const url =
      needle.length >= MIN_SERVER_QUERY_LENGTH
        ? buildSearchUrl({
            baseUrl: API_URLS.baseurl,
            query: query.trim(),
            scope: 'all',
            groupId: null,
            productId,
            filters: EMPTY_SEARCH_FILTERS,
            userIdFor: () => null,
          })
        : null;
    if (!url) {
      setFound([]);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      fetchChatSearch(url, controller.signal)
        .then(body => {
          if (body) setFound(body.results ?? []);
        })
        .catch(() => undefined);
    }, DEBOUNCE_MS);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [needle, query, productId]);
  return found;
}

function SwitcherOption({
  item,
  query,
  selected,
  onHover,
  onChoose,
}: {
  item: QuickSwitcherItem;
  query: string;
  selected: boolean;
  onHover: () => void;
  onChoose: () => void;
}) {
  const result = item.kind === 'message' || item.kind === 'file' ? item.result : null;
  return (
    <div
      id={`chat-switcher-${item.key}`}
      role="option"
      aria-selected={selected}
      tabIndex={-1}
      onMouseMove={onHover}
      onClick={onChoose}
      onKeyDown={event => {
        if (event.key === 'Enter') onChoose();
      }}
      className={clsx(
        'flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-[13px]',
        selected ? 'bg-blue-50 text-blue-900 dark:bg-blue-500/15 dark:text-blue-100' : 'text-tr-text-primary',
      )}
    >
      <span className="min-w-0 flex-1 truncate">
        <HighlightedText text={result ? snippetAround(item.label, query, SNIPPET_RADIUS) : item.label} query={query} />
      </span>
      {result && <span className="flex-none truncate text-[12px] text-tr-text-tertiary">{displayNameOf(result)}</span>}
      {item.kind === 'person' && (
        <span className="flex-none text-[12px] text-tr-text-tertiary">@{item.person.username}</span>
      )}
    </div>
  );
}

/** Ctrl K inside chat: one box for conversations, people, messages and files. */
export function ChatQuickSwitcher({
  locale,
  productId,
  initialQuery = '',
  conversations,
  people,
  formatPreview,
  onChoose,
  onClose,
}: Props) {
  const t = (key: string) => translate(locale, `chatSwitcher.${key}`);
  const [query, setQuery] = React.useState(initialQuery);
  const [active, setActive] = React.useState(0);
  const input = React.useRef<HTMLInputElement>(null);
  const list = React.useRef<HTMLDivElement>(null);
  const needle = query.trim().toLocaleLowerCase(locale);

  React.useEffect(() => {
    input.current?.focus();
  }, []);
  const found = useServerHits(query, needle, productId);

  const sections = React.useMemo(
    () => quickSwitcherSections({ needle, locale, conversations, people, found, formatPreview }),
    [conversations, people, found, needle, locale, formatPreview],
  );
  const flat = React.useMemo(() => sections.flatMap(section => section.items), [sections]);

  React.useEffect(() => {
    setActive(0);
  }, [query]);
  React.useEffect(() => {
    list.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.scrollIntoView?.({ block: 'nearest' });
  }, [active]);

  const keyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      onClose();
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActive(index => Math.min(flat.length - 1, index + 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive(index => Math.max(0, index - 1));
    } else if (event.key === 'Enter' && flat[active]) {
      event.preventDefault();
      onChoose(flat[active]);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/40 p-4 pt-[12vh]"
      role="presentation"
      onMouseDown={event => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t('title')}
        onKeyDown={keyDown}
        className="chat-switcher flex max-h-[min(560px,76vh)] w-full max-w-[600px] flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-950"
      >
        <div className="flex h-12 flex-none items-center gap-2 border-b border-slate-200 px-4 dark:border-slate-800">
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            className="text-tr-text-tertiary"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-3.5-3.5" />
          </svg>
          <input
            ref={input}
            value={query}
            onChange={event => setQuery(event.target.value)}
            placeholder={t('placeholder')}
            aria-label={t('placeholder')}
            role="combobox"
            aria-expanded="true"
            aria-controls="chat-switcher-list"
            aria-activedescendant={flat[active] ? `chat-switcher-${flat[active].key}` : undefined}
            className="chat-switcher-input h-full min-w-0 flex-1 bg-transparent text-[15px] text-tr-text-primary placeholder:text-tr-text-tertiary"
          />
          <kbd className="rounded border border-slate-200 px-1.5 text-[11px] text-tr-text-tertiary dark:border-slate-700">
            Esc
          </kbd>
        </div>
        <div
          ref={list}
          id="chat-switcher-list"
          role="listbox"
          aria-label={t('title')}
          className="min-h-0 flex-1 overflow-y-auto p-2"
        >
          {flat.length === 0 && <p className="px-3 py-6 text-center text-[13px] text-tr-text-tertiary">{t('empty')}</p>}
          {sections.map(section => (
            <div key={section.key} role="group" aria-label={t(section.key)} className="mb-1">
              <p
                className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wide text-tr-text-tertiary"
                aria-hidden="true"
              >
                {t(section.key)}
              </p>
              {section.items.map(item => {
                const index = flat.indexOf(item);
                return (
                  <SwitcherOption
                    key={item.key}
                    item={item}
                    query={query}
                    selected={index === active}
                    onHover={() => setActive(index)}
                    onChoose={() => onChoose(item)}
                  />
                );
              })}
            </div>
          ))}
        </div>
        <div className="flex flex-none gap-4 border-t border-slate-200 px-4 py-2 text-[11px] text-tr-text-tertiary dark:border-slate-800">
          <span>↑ ↓ {t('move')}</span>
          <span>Enter {t('open')}</span>
        </div>
      </div>
    </div>
  );
}
