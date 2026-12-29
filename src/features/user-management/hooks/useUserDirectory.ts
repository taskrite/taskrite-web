import React from 'react';
import { useI18n } from '@/context/LanguageContext';
import { useNotification } from '@/context/NotificationContext';
import { getApiErrorMessage } from '@/lib/api/apiErrors';
import { fetchUsers, type DirectoryUser } from '../api/userManagementApi';
import { EMPTY_FILTERS, filterUsers } from '../utils/userDirectory';

const PAGE_SIZE = 10;

/** The loaded users with column filters (applied on demand, not while typing) and paging. */
export function useUserDirectory() {
  const { locale } = useI18n();
  const { addNotification } = useNotification();
  const [users, setUsers] = React.useState<DirectoryUser[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [page, setPage] = React.useState(1);
  const [draftFilters, setDraftFilters] = React.useState(EMPTY_FILTERS);
  const [appliedFilters, setAppliedFilters] = React.useState(EMPTY_FILTERS);

  const reload = React.useCallback(async () => {
    try {
      setLoading(true);
      setUsers(await fetchUsers());
    } catch (error) {
      addNotification(getApiErrorMessage(error, { locale, operation: 'product.manage' }), 'error');
    } finally {
      setLoading(false);
    }
  }, [addNotification, locale]);

  React.useEffect(() => {
    void reload();
  }, [reload]);

  const filteredUsers = React.useMemo(
    () => filterUsers(users, appliedFilters, locale),
    [users, appliedFilters, locale],
  );
  const pageCount = Math.max(1, Math.ceil(filteredUsers.length / PAGE_SIZE));

  return {
    loading,
    reload,
    visibleUsers: filteredUsers.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    matchCount: filteredUsers.length,
    activeCount: users.filter(user => user.isActive).length,
    pendingCount: users.filter(user => !user.isEmailVerified).length,
    page,
    pageCount,
    showPreviousPage: () => setPage(current => Math.max(1, current - 1)),
    showNextPage: () => setPage(current => Math.min(pageCount, current + 1)),
    draftFilters,
    changeFilter: (key: keyof typeof EMPTY_FILTERS, value: string) =>
      setDraftFilters(current => ({ ...current, [key]: value })),
    applyFilters: () => {
      setAppliedFilters(draftFilters);
      setPage(1);
    },
    clearFilters: () => {
      setDraftFilters(EMPTY_FILTERS);
      setAppliedFilters(EMPTY_FILTERS);
      setPage(1);
    },
  };
}

export type UserDirectory = ReturnType<typeof useUserDirectory>;
