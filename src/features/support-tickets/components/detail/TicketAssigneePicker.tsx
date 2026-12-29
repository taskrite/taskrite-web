import React from 'react';
import UserAvatar from '@/components/ui/UserAvatar';
import { translate } from '@/i18n';
import type { DepartmentUser, SupportTicket } from '../../types';

/** A short list is faster to scan than to search. */
const SEARCH_FROM_COUNT = 5;

/** Makes names comparable without case, accents or the Turkish dotless i. */
function foldName(value: string, locale: string) {
  return value
    .toLocaleLowerCase(locale)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ı/g, 'i');
}

type Props = {
  menuRef: React.RefObject<HTMLDivElement | null>;
  open: boolean;
  setOpen: React.Dispatch<React.SetStateAction<boolean>>;
  assignee: SupportTicket['assignedTo'];
  options: DepartmentUser[];
  /** False without permission, without a receiving department and while the people are loading. */
  canOpen: boolean;
  currentUserId: number | null;
  isDark: boolean;
  locale: string;
  onChange: (assigneeId: number | null) => Promise<void>;
  t: (key: string) => string;
};

export default function TicketAssigneePicker({
  menuRef,
  open,
  setOpen,
  assignee,
  options,
  canOpen,
  currentUserId,
  isDark,
  locale,
  onChange,
  t,
}: Props) {
  const [query, setQuery] = React.useState('');
  React.useEffect(() => {
    if (!open) setQuery('');
  }, [open]);
  const foldedQuery = foldName(query.trim(), locale);
  const visibleOptions = foldedQuery
    ? options.filter(person => foldName(person.name, locale).includes(foldedQuery))
    : options;
  const canAssignToMe =
    canOpen &&
    currentUserId != null &&
    assignee?.id !== currentUserId &&
    options.some(person => person.userId === currentUserId);

  return (
    <div ref={menuRef} className="relative">
      <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-tr-text-tertiary">
        {t('supportTickets.sidebar.assignedTo')}
      </p>
      <button
        type="button"
        aria-expanded={open}
        aria-label={t('supportTickets.sidebar.assignedTo')}
        onClick={() => {
          if (canOpen) {
            setOpen(current => !current);
          }
        }}
        disabled={!canOpen}
        className={`flex min-h-[40px] w-full items-center gap-2 rounded-md border px-3 py-2 text-left text-sm font-semibold transition border-tr-border bg-tr-surface text-tr-text-secondary hover:bg-tr-surface-hover ${!canOpen ? 'cursor-not-allowed opacity-60' : ''}`}
      >
        {assignee ? (
          <UserAvatar
            displayName={assignee.name}
            profileImageUrl={assignee.avatarUrl ?? assignee.profileImageUrl ?? null}
            size="xs"
            isDark={isDark}
            className="h-7 w-7"
          />
        ) : (
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-tr-surface-hover text-tr-text-tertiary">
            A
          </span>
        )}
        <span className="min-w-0 flex-1 truncate">
          {assignee?.name || translate(locale, 'ui.supportTicketMetadataSidebar.selectPerson')}
        </span>
        <svg
          className={`h-4 w-4 shrink-0 transition-transform ${open ? 'rotate-180' : ''} text-tr-text-tertiary`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {canAssignToMe && (
        <button type="button" className="support-assign-me" onClick={() => void onChange(currentUserId)}>
          {translate(locale, 'supportPeople.assignToMe')}
        </button>
      )}
      {open && (
        <div className="absolute left-0 right-0 top-[calc(100%+8px)] z-50 overflow-hidden rounded-md border shadow-lg border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-950">
          {options.length > SEARCH_FROM_COUNT && (
            <div className="support-assignee-search">
              <input
                type="search"
                autoFocus
                value={query}
                onChange={event => setQuery(event.target.value)}
                placeholder={translate(locale, 'supportPeople.assigneeSearch')}
                aria-label={translate(locale, 'supportPeople.assigneeSearch')}
                onKeyDown={event => {
                  if (event.key === 'Escape') {
                    event.preventDefault();
                    setOpen(false);
                  }
                }}
              />
            </div>
          )}
          <div className="max-h-60 overflow-y-auto py-1.5">
            <button
              type="button"
              onClick={async () => {
                setOpen(false);
                await onChange(null);
              }}
              className={`flex w-full items-center gap-2 px-3.5 py-2.5 text-left text-xs font-semibold transition-colors ${!assignee ? 'bg-slate-50 text-slate-900 dark:bg-slate-800 dark:text-slate-100' : 'text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-900'}`}
            >
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-tr-surface-hover text-tr-text-tertiary">
                —
              </span>
              <span>{translate(locale, 'ui.supportTicketMetadataSidebar.unassigned2')}</span>
            </button>
            {visibleOptions.length === 0 && (
              <p className="support-assignee-empty">{translate(locale, 'supportPeople.noMatches')}</p>
            )}
            {visibleOptions.map(person => {
              const active = assignee?.id === person.userId;
              return (
                <button
                  type="button"
                  key={person.userId}
                  onClick={async () => {
                    setOpen(false);
                    await onChange(person.userId);
                  }}
                  className={`flex w-full items-center gap-2 px-3.5 py-2.5 text-left text-xs font-semibold transition-colors ${active ? 'bg-slate-50 text-slate-900 dark:bg-slate-800 dark:text-slate-100' : 'text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-900'}`}
                >
                  <UserAvatar
                    displayName={person.name}
                    profileImageUrl={person.avatarUrl ?? person.profileImageUrl ?? null}
                    size="xs"
                    isDark={isDark}
                  />
                  <span className="min-w-0 flex-1 truncate">{person.name}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
