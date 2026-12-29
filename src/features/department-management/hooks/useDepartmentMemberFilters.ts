import React from 'react';
import type { DepartmentMember } from '../types';
import { departmentMemberRole, filterDepartmentMembers } from '../utils/departmentMembers';

const PAGE_SIZE = 50;

/** Search, role filter and "show more" of the member list. */
export function useDepartmentMemberFilters(members: DepartmentMember[], scopeKey: string) {
  const [search, setSearch] = React.useState('');
  const [role, setRole] = React.useState('all');
  const [limit, setLimit] = React.useState(PAGE_SIZE);

  React.useLayoutEffect(() => {
    setLimit(PAGE_SIZE);
  }, [scopeKey]);

  const filtered = React.useMemo(() => filterDepartmentMembers(members, search, role), [members, role, search]);
  const roles = React.useMemo(
    () => Array.from(new Set(members.map(member => departmentMemberRole(member.role)))),
    [members],
  );

  return {
    search,
    setSearch,
    role,
    setRole,
    roles,
    filtered,
    visible: filtered.slice(0, limit),
    showMore: () => setLimit(current => current + PAGE_SIZE),
  };
}

export type DepartmentMemberFilters = ReturnType<typeof useDepartmentMemberFilters>;
