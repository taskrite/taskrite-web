import React from 'react';
import { useI18n } from '@/context/LanguageContext';
import type { TableSort } from '../hooks/useTableSort';
import { GroupArrowIcon } from './ClockworkIcons';

export function SortableHeader<Key extends string>({
  column,
  label,
  className,
  sort,
  onSort,
}: {
  column: Key;
  label: string;
  className?: string;
  sort: TableSort<Key>;
  onSort: (column: Key) => void;
}) {
  const active = sort.key === column;
  const ascending = sort.dir === 1;
  return (
    <th scope="col" aria-sort={active ? (ascending ? 'ascending' : 'descending') : 'none'} className={className}>
      <button type="button" className="cw-sort" onClick={() => onSort(column)}>
        {label}
        <span aria-hidden="true" data-active={active || undefined}>
          {active ? (ascending ? '↑' : '↓') : '↕'}
        </span>
      </button>
    </th>
  );
}

/** Rows by role, or one flat list. */
export function GroupingSwitch({
  as: Wrapper = 'div',
  grouped,
  onChange,
}: {
  as?: 'div' | 'span';
  grouped: boolean;
  onChange: (grouped: boolean) => void;
}) {
  const { t } = useI18n();
  return (
    <Wrapper role="group" aria-label={t('clockworkRedesign.grouping')} className="cw-segmented">
      <span className="cw-segmented-label">{t('clockworkRedesign.groupBy')}</span>
      <button type="button" aria-pressed={grouped} onClick={() => onChange(true)}>
        {t('clockworkRedesign.role')}
      </button>
      <button type="button" aria-pressed={!grouped} onClick={() => onChange(false)}>
        {t('clockworkRedesign.none')}
      </button>
    </Wrapper>
  );
}

export function GroupToggle({
  name,
  peopleCount,
  open,
  onToggle,
  children,
}: {
  name: string;
  peopleCount: number;
  open: boolean;
  onToggle: () => void;
  children?: React.ReactNode;
}) {
  const { t } = useI18n();
  return (
    <button type="button" className="cw-group-toggle" aria-expanded={open} onClick={onToggle}>
      <GroupArrowIcon open={open} />
      <span className="truncate">{name}</span>
      <span className="cw-muted">{t('clockworkRedesign.people', { count: peopleCount })}</span>
      {children}
    </button>
  );
}

export function Pager({
  page,
  pageCount,
  onPage,
}: {
  page: number;
  pageCount: number;
  onPage: (page: number) => void;
}) {
  const { t } = useI18n();
  return (
    <nav aria-label={t('clockworkRedesign.pages')} className="cw-pager">
      <button
        type="button"
        disabled={page === 0}
        onClick={() => onPage(page - 1)}
        aria-label={t('clockworkRedesign.previousPage')}
      >
        ‹
      </button>
      {Array.from({ length: pageCount }, (_, index) => (
        <button
          key={index}
          type="button"
          aria-current={index === page ? 'page' : undefined}
          onClick={() => onPage(index)}
        >
          {index + 1}
        </button>
      ))}
      <button
        type="button"
        disabled={page >= pageCount - 1}
        onClick={() => onPage(page + 1)}
        aria-label={t('clockworkRedesign.nextPage')}
      >
        ›
      </button>
    </nav>
  );
}
