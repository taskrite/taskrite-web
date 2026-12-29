import React from 'react';
import clsx from 'clsx';
import EnterpriseState from '@/components/feedback/EnterpriseState';
import { EnterpriseCard, EnterpriseStatusBadge, EnterpriseToolbar } from '@/components/layout/EnterpriseShell';
import UserAvatar from '@/components/ui/UserAvatar';
import { useI18n } from '@/context/LanguageContext';
import { useTheme } from '@/context/ThemeContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import type { DirectoryUser } from '../api/userManagementApi';
import type { UserDirectory } from '../hooks/useUserDirectory';
import { useUserManagementText } from '../hooks/useUserManagementText';
import { activeLabel, formatCreatedAt, verifiedLabel, type DirectoryFilters } from '../utils/userDirectory';

const COLUMNS: Array<{ key: keyof DirectoryFilters; labelKey: string; searchLabelKey: string }> = [
  { key: 'username', labelKey: 'username', searchLabelKey: 'searchUsername' },
  { key: 'name', labelKey: 'name', searchLabelKey: 'searchName' },
  { key: 'email', labelKey: 'email', searchLabelKey: 'searchEmail' },
  { key: 'status', labelKey: 'status', searchLabelKey: 'searchStatus' },
  { key: 'verified', labelKey: 'verified', searchLabelKey: 'searchVerified' },
  { key: 'createdAt', labelKey: 'created', searchLabelKey: 'searchCreated' },
];

type RowActions = {
  onEdit: (user: DirectoryUser) => void;
  onResetPassword: (user: DirectoryUser) => void;
};

export function UserDirectoryTable({ directory, onEdit, onResetPassword }: RowActions & { directory: UserDirectory }) {
  const { theme } = useTheme();
  const label = useUserManagementText();
  const workspace = getWorkspaceStyles(theme);
  const { loading, visibleUsers, matchCount, page, pageCount, showPreviousPage, showNextPage } = directory;
  const { draftFilters, changeFilter, applyFilters, clearFilters } = directory;

  const handleFilterKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      applyFilters();
    }
  };

  return (
    <EnterpriseCard theme={theme} className={clsx('border', workspace.surface)}>
      <EnterpriseToolbar theme={theme} title={label('userDirectory')} subtitle={label('sensitiveDataSuchPassword')} />

      {loading ? (
        <div className="p-5">
          <EnterpriseState
            variant="loading"
            compact
            title={label('userDirectory')}
            description={label('sensitiveDataSuchPassword')}
          />
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="min-w-full">
            <thead className={clsx('border-y', workspace.tableHeader, workspace.border)}>
              <tr>
                {COLUMNS.map(({ key, labelKey }) => (
                  <th key={key} className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-[0.16em]">
                    {label(labelKey)}
                  </th>
                ))}
                <th className="px-5 py-3 text-right text-xs font-semibold uppercase tracking-[0.16em]">
                  {label('actions')}
                </th>
              </tr>
              <tr className={clsx('border-t', workspace.border)}>
                {COLUMNS.map(({ key, searchLabelKey }) => (
                  <th key={key} className="px-5 py-3 text-left">
                    <input
                      aria-label={label(searchLabelKey)}
                      value={draftFilters[key]}
                      onChange={event => changeFilter(key, event.target.value)}
                      onKeyDown={handleFilterKeyDown}
                      placeholder={label(searchLabelKey)}
                      className={clsx('h-10 w-full rounded-xl border px-3 text-sm outline-none', workspace.inputSoft)}
                    />
                  </th>
                ))}
                <th className="px-5 py-3">
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={applyFilters}
                      className="tr-button-primary rounded-xl bg-blue-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-blue-700"
                    >
                      {label('search')}
                    </button>
                    <button
                      type="button"
                      onClick={clearFilters}
                      className={clsx(
                        'rounded-xl border px-3 py-2 text-xs font-semibold transition',
                        workspace.buttonSecondary,
                      )}
                    >
                      {label('clear')}
                    </button>
                  </div>
                </th>
              </tr>
            </thead>
            <tbody>
              {visibleUsers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10">
                    <EnterpriseState
                      variant="empty"
                      compact
                      title={label('noUsersFound')}
                      description={label('tryChangingSearchTerm')}
                    />
                  </td>
                </tr>
              ) : (
                visibleUsers.map(user => (
                  <UserRow key={user.id} user={user} onEdit={onEdit} onResetPassword={onResetPassword} />
                ))
              )}
            </tbody>
          </table>
          <div
            className={clsx(
              'flex flex-col gap-3 border-t px-5 py-4 text-sm sm:flex-row sm:items-center sm:justify-between',
              workspace.border,
            )}
          >
            <p className={workspace.textMuted}>
              {matchCount} {label('totalUsers').toLowerCase()} · {label('page')} {page} / {pageCount}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={showPreviousPage}
                disabled={page === 1}
                className={clsx(
                  'rounded-xl border px-3 py-2 text-sm font-medium transition',
                  workspace.buttonSecondary,
                  page === 1 && 'cursor-not-allowed opacity-50',
                )}
              >
                {label('previous')}
              </button>
              <div
                className={clsx(
                  'min-w-[44px] rounded-xl border px-3 py-2 text-center text-sm font-semibold',
                  workspace.surfaceMuted,
                  workspace.border,
                )}
              >
                {page}
              </div>
              <button
                type="button"
                onClick={showNextPage}
                disabled={page === pageCount}
                className={clsx(
                  'rounded-xl border px-3 py-2 text-sm font-medium transition',
                  workspace.buttonSecondary,
                  page === pageCount && 'cursor-not-allowed opacity-50',
                )}
              >
                {label('next')}
              </button>
            </div>
          </div>
        </div>
      )}
    </EnterpriseCard>
  );
}

function UserRow({ user, onEdit, onResetPassword }: RowActions & { user: DirectoryUser }) {
  const { theme } = useTheme();
  const { locale } = useI18n();
  const label = useUserManagementText();
  const workspace = getWorkspaceStyles(theme);
  return (
    <tr className={clsx('border-b', workspace.border, workspace.hover)}>
      <td className="px-5 py-4">
        <div className="flex items-center gap-3">
          <UserAvatar
            displayName={`${user.name} ${user.surname}`.trim() || user.username}
            username={user.username}
            profileImageUrl={user.avatarUrl ?? user.profileImageUrl ?? null}
            size="md"
            roundedClassName="rounded-lg"
            isDark={theme === 'dark'}
          />
          <div>
            <p className={clsx('text-sm font-semibold', workspace.textPrimary)}>{user.username}</p>
            <p className={clsx('mt-1 text-xs', workspace.textMuted)}>ID: {user.id}</p>
          </div>
        </div>
      </td>
      <td className="px-5 py-4">
        <div>
          <p className={clsx('text-sm font-medium', workspace.textPrimary)}>
            {user.name} {user.surname}
          </p>
          <p className={clsx('mt-1 text-xs', workspace.textMuted)}>{user.phone || '-'}</p>
        </div>
      </td>
      <td className={clsx('px-5 py-4 text-sm', workspace.textSecondary)}>{user.mail}</td>
      <td className="px-5 py-4">
        <EnterpriseStatusBadge theme={theme} tone={user.isActive ? 'success' : 'neutral'} dot>
          {activeLabel(user, locale)}
        </EnterpriseStatusBadge>
      </td>
      <td className="px-5 py-4">
        <EnterpriseStatusBadge theme={theme} tone={user.isEmailVerified ? 'info' : 'warning'} dot>
          {verifiedLabel(user, locale)}
        </EnterpriseStatusBadge>
      </td>
      <td className={clsx('px-5 py-4 text-sm', workspace.textSecondary)}>
        {formatCreatedAt(user.insertDatetime, locale)}
      </td>
      <td className="px-5 py-4 text-right">
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => onEdit(user)}
            title={label('editUser2')}
            aria-label={label('editUser2')}
            className={clsx(
              'inline-flex h-10 w-10 items-center justify-center rounded-xl border transition',
              workspace.buttonSecondary,
            )}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className="h-4 w-4"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M16.862 3.487a2.25 2.25 0 113.182 3.182L8.25 18.463 3 20.25l1.787-5.25L16.862 3.487z"
              />
            </svg>
          </button>
          <button
            type="button"
            onClick={() => onResetPassword(user)}
            title={label('resetPassword2')}
            aria-label={label('resetPassword2')}
            className={clsx(
              'inline-flex h-10 w-10 items-center justify-center rounded-xl border transition',
              workspace.buttonSecondary,
            )}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className="h-4 w-4"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M16 10V7a4 4 0 10-8 0v3M5 10h14v10H5z" />
            </svg>
          </button>
        </div>
      </td>
    </tr>
  );
}
