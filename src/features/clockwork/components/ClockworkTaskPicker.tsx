import React from 'react';
import clsx from 'clsx';
import { Combobox, ComboboxInput, ComboboxOption, ComboboxOptions } from '@headlessui/react';
import API_URLS from '@/config/apiConfig';
import { authFetch } from '@/lib/api/apiClient';
import { normalizeSearchResults } from '@/features/global-search/utils/searchResults';
import { taskKey } from '@/features/task-management/utils/taskKey';
import { translate } from '@/i18n';

export type ClockworkTaskChoice = { taskId: number | null; title: string };

type Option =
  { kind: 'task'; taskId: number; title: string } | { kind: 'recent'; title: string } | { kind: 'free'; title: string };

/**
 * Picks the task a time entry belongs to. Searches every task of the product (not only recent entries); typed text
 * that matches no task stays possible, but is shown explicitly as an entry without a linked task.
 */
export function ClockworkTaskPicker({
  productId,
  value,
  taskId,
  recentTasks,
  locale,
  disabled,
  invalid,
  describedBy,
  inputClassName,
  onChange,
}: {
  productId: number | null;
  value: string;
  taskId: number | null | undefined;
  recentTasks: string[];
  locale: string;
  disabled?: boolean;
  invalid?: boolean;
  describedBy?: string;
  inputClassName: string;
  onChange: (choice: ClockworkTaskChoice) => void;
}) {
  const [query, setQuery] = React.useState('');
  const [results, setResults] = React.useState<{ taskId: number; title: string }[]>([]);
  const [searching, setSearching] = React.useState(false);

  React.useEffect(() => {
    const term = query.trim();
    if (!productId || term.length < 2) {
      setResults([]);
      setSearching(false);
      return;
    }
    const controller = new AbortController();
    setSearching(true);
    const timer = window.setTimeout(async () => {
      try {
        const response = await authFetch(
          `${API_URLS.tasks}/search?productId=${productId}&query=${encodeURIComponent(term)}&limit=8`,
          { signal: controller.signal },
        );
        if (!response.ok) throw new Error('search failed');
        const found = normalizeSearchResults('task', await response.json(), term, locale);
        if (!controller.signal.aborted) setResults(found.map(item => ({ taskId: item.id, title: item.title })));
      } catch {
        if (!controller.signal.aborted) setResults([]);
      } finally {
        if (!controller.signal.aborted) setSearching(false);
      }
    }, 250);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [locale, productId, query]);

  const term = query.trim();
  const fold = (text: string) => text.toLocaleLowerCase(locale);
  const options: Option[] = [
    ...results.map(item => ({ kind: 'task' as const, ...item })),
    ...recentTasks
      .filter(title => !term || fold(title).includes(fold(term)))
      .filter(title => !results.some(item => item.title === title))
      .slice(0, 5)
      .map(title => ({ kind: 'recent' as const, title })),
  ];
  const exact = options.some(option => fold(option.title) === fold(term));
  if (term && !exact) options.push({ kind: 'free', title: term });

  const select = (option: Option | null) => {
    if (!option) return;
    onChange({ taskId: option.kind === 'task' ? option.taskId : null, title: option.title });
    setQuery('');
  };

  return (
    <Combobox<Option | null> value={null} onChange={select} disabled={disabled} immediate>
      <div className="relative">
        <ComboboxInput
          className={inputClassName}
          aria-invalid={invalid}
          aria-describedby={describedBy}
          placeholder={translate(locale, 'ui.clockworkTaskPicker.placeholder')}
          displayValue={() => value}
          onChange={event => {
            setQuery(event.target.value);
            onChange({ taskId: null, title: event.target.value });
          }}
        />
        {taskId ? (
          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rounded bg-blue-50 px-1.5 py-0.5 text-[11px] font-semibold text-blue-700 dark:bg-blue-500/15 dark:text-blue-200">
            {taskKey(taskId)}
          </span>
        ) : null}
      </div>
      <ComboboxOptions
        anchor={{ to: 'bottom start', gap: 4 }}
        portal
        modal={false}
        className="z-[1300] w-[var(--input-width)] rounded-md border border-slate-200 bg-white p-1 text-sm shadow-lg empty:invisible dark:border-slate-700 dark:bg-slate-900"
      >
        {searching && (
          <div className="px-3 py-2 text-xs text-slate-500">
            {translate(locale, 'ui.clockworkTaskPicker.searching')}
          </div>
        )}
        {options.map(option => (
          <ComboboxOption
            key={`${option.kind}:${option.kind === 'task' ? option.taskId : option.title}`}
            value={option}
            className={({ focus }) =>
              clsx(
                'flex cursor-pointer items-center justify-between gap-3 rounded px-3 py-2',
                focus && 'bg-slate-100 dark:bg-slate-800',
              )
            }
          >
            <span className="min-w-0 truncate text-slate-900 dark:text-slate-100">{option.title}</span>
            <span className="shrink-0 text-[11px] text-slate-500">
              {option.kind === 'task'
                ? taskKey(option.taskId)
                : option.kind === 'recent'
                  ? translate(locale, 'ui.clockworkTaskPicker.recent')
                  : translate(locale, 'ui.clockworkTaskPicker.withoutTask')}
            </span>
          </ComboboxOption>
        ))}
        {!searching && term.length >= 2 && results.length === 0 && (
          <div className="px-3 py-2 text-xs text-slate-500">{translate(locale, 'ui.clockworkTaskPicker.noMatch')}</div>
        )}
      </ComboboxOptions>
    </Combobox>
  );
}
