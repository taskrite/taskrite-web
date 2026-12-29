import React from 'react';
import { useI18n } from '@/context/LanguageContext';
import { useNotification } from '@/context/NotificationContext';
import type { useAsyncScope } from '@/hooks/useAsyncScope';
import { errorStatus } from '@/lib/api/errorShape';
import { addDepartmentMemberResponse } from '../api/departmentApi';
import type { Department, DepartmentMember } from '../types';
import type { DepartmentManagementCopy } from '../utils/departmentManagementCopy';
import { assignableUsers, searchProductUsers } from '../utils/departmentMembers';
import type { ProductPeople } from './useProductPeople';

const PAGE_SIZE = 50;

/** Statuses after which the department or the right to manage it is gone. */
const ACCESS_LOST = [401, 403, 404, 410];

/** Dialog that adds people of the product to the opened department. */
export function useMemberPicker({
  productId,
  department,
  canManage,
  people,
  members,
  membersFailed,
  scope,
  copy,
  fetchMembers,
  fetchDepartments,
  onAccessLost,
}: {
  productId: number | null;
  department: Department | null;
  canManage: boolean;
  people: ProductPeople;
  members: DepartmentMember[];
  membersFailed: boolean;
  scope: ReturnType<typeof useAsyncScope>;
  copy: DepartmentManagementCopy;
  fetchMembers: (departmentId: number) => Promise<void>;
  fetchDepartments: () => Promise<void>;
  onAccessLost: (status: number) => void;
}) {
  const { t, locale } = useI18n();
  const { addNotification } = useNotification();
  const [open, setOpen] = React.useState(false);
  const [search, setSearch] = React.useState('');
  const [limit, setLimit] = React.useState(PAGE_SIZE);
  const [selectedUserIds, setSelectedUserIds] = React.useState<number[]>([]);
  const [adding, setAdding] = React.useState(false);
  const [error, setError] = React.useState('');
  const addLock = React.useRef(false);

  React.useLayoutEffect(() => {
    setSelectedUserIds([]);
    setOpen(false);
    setAdding(false);
    setError('');
    addLock.current = false;
  }, [scope.key]);

  const candidates = React.useMemo(() => assignableUsers(people.users, members), [people.users, members]);
  const matches = React.useMemo(() => searchProductUsers(candidates, search, locale), [candidates, search, locale]);

  const showPicker = () => {
    setSelectedUserIds([]);
    setSearch('');
    setLimit(PAGE_SIZE);
    setError('');
    setOpen(true);
  };

  const close = () => {
    setOpen(false);
    setSearch('');
    setSelectedUserIds([]);
  };

  const addSelected = async () => {
    if (!canManage || !productId || !department || membersFailed || people.failure || people.loading || addLock.current)
      return;
    const assignable = new Set(candidates.map(user => user.userId));
    const requested = selectedUserIds.filter(id => assignable.has(id));
    if (!requested.length) return;
    const isCurrent = scope.capture();
    const departmentId = department.id;
    const added = new Set<number>();
    addLock.current = true;
    setAdding(true);
    setError('');
    try {
      const correlationId = `department-members-${departmentId}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      for (const userId of requested) {
        if (!isCurrent()) return;
        const response = await addDepartmentMemberResponse(productId, departmentId, userId, correlationId);
        if (!response.ok) throw Object.assign(new Error(copy.saveError), { status: response.status });
        added.add(userId);
      }
      if (!isCurrent()) return;
      addNotification(copy.userAdded, 'success');
      setOpen(false);
      setSelectedUserIds([]);
      await fetchMembers(departmentId);
      if (isCurrent()) await fetchDepartments();
    } catch (failure) {
      if (!isCurrent()) return;
      const status = errorStatus(failure);
      if (status !== undefined && ACCESS_LOST.includes(status)) {
        onAccessLost(status);
        setSelectedUserIds([]);
        setOpen(false);
      } else {
        // Keep only the people who are still missing, so a retry does not add anyone twice.
        setSelectedUserIds(ids => ids.filter(id => !added.has(id)));
        setError(added.size ? t('adminWave.membershipRetry') : copy.saveError);
        if (added.size) await fetchMembers(departmentId);
      }
    } finally {
      if (isCurrent()) {
        addLock.current = false;
        setAdding(false);
      }
    }
  };

  return {
    open,
    show: showPicker,
    close,
    search,
    changeSearch: (value: string) => {
      setSearch(value);
      setLimit(PAGE_SIZE);
    },
    candidates,
    matches,
    visible: matches.slice(0, limit),
    showMore: () => setLimit(current => current + PAGE_SIZE),
    selectedUserIds,
    toggle: (userId: number) =>
      setSelectedUserIds(current =>
        current.includes(userId) ? current.filter(id => id !== userId) : [...current, userId],
      ),
    clearSelection: () => setSelectedUserIds([]),
    adding,
    error,
    addSelected,
  };
}

export type MemberPicker = ReturnType<typeof useMemberPicker>;
