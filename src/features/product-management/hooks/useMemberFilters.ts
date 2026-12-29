import React from 'react';
import { useI18n } from '@/context/LanguageContext';
import type { TeamMember } from '../types';

const PAGE_SIZE = 50;

/** Search, role filter and "show more" of the member list. A new filter starts again at the first page. */
export function useMemberFilters(members: TeamMember[], scopeKey: string) {
  const { locale } = useI18n();
  const [search, setSearch] = React.useState('');
  const [role, setRole] = React.useState('');
  const [limit, setLimit] = React.useState(PAGE_SIZE);

  React.useLayoutEffect(() => {
    setSearch('');
    setRole('');
    setLimit(PAGE_SIZE);
  }, [scopeKey]);

  const roles = React.useMemo(() => Array.from(new Set(members.map(member => member.role))), [members]);
  const filtered = React.useMemo(() => {
    const term = search.trim().toLocaleLowerCase(locale);
    return members.filter(
      member =>
        (!role || member.role === role) &&
        (!term || `${member.name} ${member.email}`.toLocaleLowerCase(locale).includes(term)),
    );
  }, [members, search, role, locale]);

  return {
    search,
    changeSearch: (value: string) => {
      setSearch(value);
      setLimit(PAGE_SIZE);
    },
    role,
    changeRole: (value: string) => {
      setRole(value);
      setLimit(PAGE_SIZE);
    },
    roles,
    filtered,
    visible: filtered.slice(0, limit),
    showMore: () => setLimit(current => current + PAGE_SIZE),
  };
}

export type MemberFilters = ReturnType<typeof useMemberFilters>;
