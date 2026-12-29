import React from 'react';
import { translate, type Locale } from '@/i18n';
import type { ChatUserSummary } from '../../types';
import { displayNameOf } from '../../utils/chatUserUtils';
import {
  SEARCH_DAY_OPTIONS,
  type ChatSearchFilters,
  type ChatSearchKind,
  type ChatSearchSort,
} from '../../utils/search/chatServerSearch';
import { findPeople } from '../../utils/search/peopleSearch';
import { FilterMenu, FilterToggle, MenuOption } from './SearchMenus';

const KINDS: ChatSearchKind[] = ['all', 'messages', 'files', 'tasks'];
const SORTS: ChatSearchSort[] = ['newest', 'oldest'];
const MAX_PEOPLE = 8;

type FilterProps = {
  filters: ChatSearchFilters;
  locale: Locale;
  updateFilters: (patch: Partial<ChatSearchFilters>) => void;
};

const searchText = (locale: Locale, key: string, values?: Record<string, string | number>) =>
  translate(locale, `chatSearch.${key}`, values);

const senderIdOf = (person: ChatUserSummary) => person.userId ?? person.id;

function SenderFilter({ filters, locale, updateFilters, people }: FilterProps & { people: ChatUserSummary[] }) {
  const [query, setQuery] = React.useState('');
  const t = (key: string, values?: Record<string, string | number>) => searchText(locale, key, values);
  const sender =
    filters.fromUserId !== null ? people.find(person => senderIdOf(person) === filters.fromUserId) : undefined;
  const matches = findPeople(people, query, locale, MAX_PEOPLE);
  return (
    <FilterMenu
      label={sender ? t('fromName', { name: displayNameOf(sender) }) : t('from')}
      active={Boolean(sender)}
      clearLabel={t('clearFilter')}
      onClear={() => updateFilters({ fromUserId: null })}
    >
      {close => (
        <>
          <input
            className="chat-search-menu-input"
            value={query}
            autoFocus
            placeholder={t('fromPlaceholder')}
            aria-label={t('fromPlaceholder')}
            onChange={event => setQuery(event.target.value)}
          />
          {matches.map(person => (
            <MenuOption
              key={person.username}
              checked={senderIdOf(person) === filters.fromUserId}
              onSelect={() => {
                updateFilters({ fromUserId: senderIdOf(person) });
                setQuery('');
                close();
              }}
            >
              {displayNameOf(person)}
            </MenuOption>
          ))}
          {matches.length === 0 && <p className="chat-search-menu-empty">{t('noPeople')}</p>}
        </>
      )}
    </FilterMenu>
  );
}

/** The row under the query: sender, date and kind menus, quick toggles and the sort order. */
export function SearchFilters({ filters, locale, updateFilters, people }: FilterProps & { people: ChatUserSummary[] }) {
  const t = (key: string, values?: Record<string, string | number>) => searchText(locale, key, values);
  return (
    <div className="chat-search-filters-row">
      <SenderFilter filters={filters} locale={locale} updateFilters={updateFilters} people={people} />
      <FilterMenu
        label={filters.days ? t('lastDays', { count: filters.days }) : t('date')}
        active={filters.days !== null}
        clearLabel={t('clearFilter')}
        onClear={() => updateFilters({ days: null })}
      >
        {close =>
          [null, ...SEARCH_DAY_OPTIONS].map(days => (
            <MenuOption
              key={days}
              checked={filters.days === days}
              onSelect={() => {
                updateFilters({ days });
                close();
              }}
            >
              {days === null ? t('anyTime') : t('lastDays', { count: days })}
            </MenuOption>
          ))
        }
      </FilterMenu>
      <FilterMenu
        label={filters.kind === 'all' ? t('kind') : t(`kind_${filters.kind}`)}
        active={filters.kind !== 'all'}
        clearLabel={t('clearFilter')}
        onClear={() => updateFilters({ kind: 'all' })}
      >
        {close =>
          KINDS.map(kind => (
            <MenuOption
              key={kind}
              checked={filters.kind === kind}
              onSelect={() => {
                updateFilters({ kind });
                close();
              }}
            >
              {t(`kind_${kind}`)}
            </MenuOption>
          ))
        }
      </FilterMenu>
      <FilterToggle label={t('hasFile')} pressed={filters.hasFile} onChange={hasFile => updateFilters({ hasFile })} />
      <FilterToggle label={t('hasTask')} pressed={filters.hasTask} onChange={hasTask => updateFilters({ hasTask })} />
      <FilterToggle
        label={t('mentionsMe')}
        pressed={filters.mentionsMe}
        onChange={mentionsMe => updateFilters({ mentionsMe })}
      />
      <span className="ml-auto" />
      <FilterMenu label={t(`sort_${filters.sort}`)} active={false} clearLabel={t('clearFilter')}>
        {close =>
          SORTS.map(sort => (
            <MenuOption
              key={sort}
              checked={filters.sort === sort}
              onSelect={() => {
                updateFilters({ sort });
                close();
              }}
            >
              {t(`sort_${sort}`)}
            </MenuOption>
          ))
        }
      </FilterMenu>
    </div>
  );
}
