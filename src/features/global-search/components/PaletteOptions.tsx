import React from 'react';
import { SidebarIcon } from '@/components/icons/SidebarIcon';
import { useI18n } from '@/context/LanguageContext';
import { useTheme } from '@/context/ThemeContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { translate } from '@/i18n';
import type { PaletteCommand, PaletteIcon } from '../utils/commands';
import type { PaletteItem } from '../utils/paletteState';
import {
  searchHighlightParts,
  searchLocale,
  searchMetadataLabel,
  searchRecordKey,
  type SearchRecordType,
  type SearchResult,
} from '../utils/searchResults';
import { ROW_TONE } from './rowTone';

const SELECTED_ROW = 'border-blue-200 bg-blue-50 dark:border-blue-500/40 dark:bg-blue-500/10';
const RECORD_ICONS: Record<SearchRecordType, PaletteIcon> = {
  task: 'taskManagement',
  ticket: 'supportRequests',
  todo: 'todos',
};

export const paletteOptionId = (listId: string, item: PaletteItem) => `${listId}-${item.key}`;

/** The listbox. Focus stays in the search field; the highlighted row is only announced through it. */
export function PaletteOptions({
  id,
  items,
  query,
  selectedIndex,
  loading,
  onOpen,
  onHover,
}: {
  id: string;
  items: PaletteItem[];
  query: string;
  selectedIndex: number;
  loading: boolean;
  onOpen: (item: PaletteItem) => void;
  onHover: (index: number) => void;
}) {
  const { locale } = useI18n();
  return (
    <div
      id={id}
      role="listbox"
      aria-label={translate(locale, 'ui.globalSearch.searchResults')}
      aria-busy={loading}
      className="space-y-1"
    >
      {items.map((item, index) => {
        const selected = index === selectedIndex;
        const alignment = item.kind === 'command' ? 'items-center' : 'items-start';
        return (
          <button
            id={paletteOptionId(id, item)}
            role="option"
            aria-selected={selected}
            tabIndex={-1}
            type="button"
            key={item.key}
            onClick={() => onOpen(item)}
            onMouseEnter={() => onHover(index)}
            className={`flex w-full ${alignment} gap-3 rounded-lg border p-3 text-left ${selected ? SELECTED_ROW : `border-transparent ${ROW_TONE}`}`}
          >
            {item.kind === 'command' ? (
              <CommandRow command={item.command} />
            ) : (
              <ResultRow result={item.result} query={query} />
            )}
          </button>
        );
      })}
    </div>
  );
}

function CommandRow({ command }: { command: PaletteCommand }) {
  const { theme } = useTheme();
  const { locale } = useI18n();
  const workspace = getWorkspaceStyles(theme);
  return (
    <>
      <span aria-hidden="true" className={workspace.textMuted}>
        <SidebarIcon name={command.icon} />
      </span>
      <span className="min-w-0 flex-1">
        <span className={`block text-sm font-semibold ${workspace.textPrimary}`}>{command.label}</span>
        {command.hint && <span className={`mt-0.5 block text-xs ${workspace.textSecondary}`}>{command.hint}</span>}
      </span>
      <span
        className={`shrink-0 rounded border px-1.5 py-0.5 text-[11px] font-semibold uppercase ${workspace.border} ${workspace.textMuted}`}
      >
        {translate(locale, 'ui.globalSearch.command')}
      </span>
    </>
  );
}

function ResultRow({ result, query }: { result: SearchResult; query: string }) {
  const { theme } = useTheme();
  const { locale } = useI18n();
  const workspace = getWorkspaceStyles(theme);
  const recordKey = searchRecordKey(result.type, result.id);
  const dueDate = result.dueDate ? new Date(result.dueDate) : null;
  const badges = [result.status, result.priority].filter((value): value is string => Boolean(value));
  return (
    <>
      <span aria-hidden="true" className={`mt-1 ${workspace.textMuted}`}>
        <SidebarIcon name={RECORD_ICONS[result.type]} />
      </span>
      <span className="min-w-0 flex-1">
        <span className={`mb-1 block text-[11px] font-semibold uppercase tracking-wide ${workspace.textMuted}`}>
          {recordKey ? `${recordKey} · ` : ''}
          {translate(locale, `ui.globalSearch.${result.type}`)}
        </span>
        <span className={`block break-words text-sm font-semibold ${workspace.textPrimary}`}>
          {searchHighlightParts(result.title, query, locale).map((part, index) =>
            part.match ? (
              <mark key={index} className="rounded-sm bg-blue-500/15 text-inherit">
                {part.text}
              </mark>
            ) : (
              <React.Fragment key={index}>{part.text}</React.Fragment>
            ),
          )}
        </span>
        {result.description && (
          <span className={`mt-1 line-clamp-2 break-words text-xs leading-5 ${workspace.textSecondary}`}>
            {result.description}
          </span>
        )}
        <span className={`mt-1.5 flex flex-wrap gap-x-2 gap-y-1 text-[11px] ${workspace.textSecondary}`}>
          {badges.map((value, index) => (
            <span key={index} className={`rounded border px-1.5 py-0.5 ${workspace.border}`}>
              {searchMetadataLabel(value, locale)}
            </span>
          ))}
          {result.context && <span>{result.context}</span>}
          {dueDate && !Number.isNaN(dueDate.getTime()) && (
            <span>{new Intl.DateTimeFormat(searchLocale(locale)).format(dueDate)}</span>
          )}
        </span>
      </span>
      <span aria-hidden="true" className={`mt-1 text-xs ${workspace.textMuted}`}>
        ↗
      </span>
    </>
  );
}
