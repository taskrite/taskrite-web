import { translate } from '@/i18n';
import { useDialogFocus } from '@/hooks/useDialogFocus';
import React from 'react';
import UserAvatar from '@/components/ui/UserAvatar';
import type { ChatUserSummary } from '../../types';
import { displayNameOf } from '../../utils/chatUserUtils';
import { resolvePresence, type PresenceStatus } from '../../utils/presence/presenceState';

type AddMemberModalProps = {
  allUsers: ChatUserSummary[];
  selectedGroupUsers: ChatUserSummary[];
  presenceStatuses: Map<string, PresenceStatus>;
  presenceHydrated: boolean;
  search: string;
  isDark: boolean;
  locale: string;
  t: (key: string) => string;
  onSearchChange: (value: string) => void;
  onClose: () => void;
  onAddMember: (userId: number) => void;
};

function userMatchesSearch(user: ChatUserSummary, search: string): boolean {
  if (!search) return true;

  const query = search.toLowerCase();
  return Boolean(
    user.username.toLowerCase().includes(query) ||
    user.name?.toLowerCase().includes(query) ||
    user.surname?.toLowerCase().includes(query),
  );
}

function isExistingMember(user: ChatUserSummary, selectedGroupUsers: ChatUserSummary[]): boolean {
  return selectedGroupUsers.some(groupUser => groupUser.id === user.id || groupUser.username === user.username);
}

export function AddMemberModal({
  allUsers,
  selectedGroupUsers,
  presenceStatuses,
  presenceHydrated,
  search,
  isDark,
  locale,
  t,
  onSearchChange,
  onClose,
  onAddMember,
}: AddMemberModalProps) {
  const availableUsers = allUsers.filter(
    user => !isExistingMember(user, selectedGroupUsers) && userMatchesSearch(user, search),
  );

  const dialogRef = React.useRef<HTMLDivElement>(null);
  const dialogTitleId = React.useId();
  useDialogFocus(true, dialogRef, onClose);
  return (
    <div
      className="fixed inset-0 bg-slate-950/55 z-50 flex justify-end"
      role="presentation"
      onClick={event => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={dialogTitleId}
        tabIndex={-1}
        className="h-full w-full max-w-[420px] overflow-hidden flex flex-col shadow-lg border-l border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950"
      >
        <div className="px-5 py-4 border-b flex items-center justify-between border-slate-200 bg-white/85 dark:border-slate-800 dark:bg-slate-950/80">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-tr-text-tertiary">
              {translate(locale, 'ui.addMemberModal.membership')}
            </p>
            <h2 id={dialogTitleId} className="mt-1 text-sm font-bold text-tr-text-primary">
              {t('groupChat.addMember')}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={translate(locale, 'common.close')}
            className="p-1.5 rounded-md transition hover:bg-tr-surface-hover text-tr-text-tertiary"
          >
            <svg
              aria-hidden="true"
              className="w-4 h-4"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="px-4 pt-4 pb-5 flex-1 overflow-y-auto">
          <div className="rounded-md border p-3 border-slate-200 bg-white/80 dark:border-slate-800 dark:bg-slate-950/45">
            <div className="relative">
              <svg
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth="1.8"
                style={isDark ? { color: '#64748b' } : { color: '#94a3b8' }}
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <input
                autoFocus
                className="mb-3 w-full rounded-md border py-2.5 pl-9 pr-3 text-sm focus:outline-none focus:ring-1 transition bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400 focus:ring-blue-400 dark:bg-slate-900 dark:border-slate-700 dark:text-white dark:placeholder-slate-500 dark:focus:ring-blue-500"
                type="text"
                value={search}
                onChange={event => onSearchChange(event.target.value)}
                placeholder={t('groupChat.searchUsers')}
              />
            </div>

            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {availableUsers.map(user => {
                const displayName = displayNameOf(user);

                return (
                  <div
                    key={user.id}
                    className="flex items-center gap-3 px-3.5 py-3 rounded-md border transition border-slate-200 bg-white/80 hover:border-slate-300 hover:bg-white dark:border-slate-800 dark:bg-slate-900/35 dark:hover:border-slate-700 dark:hover:bg-slate-800/55"
                  >
                    <UserAvatar
                      displayName={displayName}
                      username={user.username}
                      profileImageUrl={user.avatarUrl}
                      size="md"
                      presence={resolvePresence(presenceStatuses, user.username, presenceHydrated)}
                      roundedClassName="rounded-md"
                      isDark={isDark}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-slate-800 dark:text-slate-200">{displayName}</p>
                      <p className="mt-1 truncate text-xs text-slate-500">@{user.username}</p>
                    </div>
                    <button
                      onClick={() => onAddMember(user.id)}
                      className="rounded-md bg-blue-600 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-blue-700"
                    >
                      {t('groupChat.add')}
                    </button>
                  </div>
                );
              })}

              {availableUsers.length === 0 && (
                <p className="text-center py-6 text-xs text-tr-text-tertiary">
                  {search ? t('groupChat.userNotFound') : t('groupChat.allUsersAlreadyMembers')}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
