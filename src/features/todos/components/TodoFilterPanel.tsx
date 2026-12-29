import React from 'react';
import { DateInput } from '@/components/ui/DatePicker';
import { useI18n } from '@/context/LanguageContext';
import type { TodoFilters } from '../utils/productivityModel';
import { priorityLabel, STATUS_ORDER, statusLabel } from '../utils/todoPresentation';

const PRIORITY_FILTERS: Array<TodoFilters['priority']> = ['all', 'high', 'medium', 'low'];

export function TodoFilterPanel({
  filters,
  allTags,
  onChange,
}: {
  filters: TodoFilters;
  allTags: string[];
  onChange: (patch: Partial<TodoFilters>) => void;
}) {
  const { t } = useI18n();
  return (
    <div id="todo-filters" className="todos-filter-panel">
      <ChipGroup label={t('todos.detail.priority')}>
        {PRIORITY_FILTERS.map(priority => (
          <FilterChip key={priority} active={filters.priority === priority} onClick={() => onChange({ priority })}>
            {priorityLabel(priority, t)}
          </FilterChip>
        ))}
      </ChipGroup>
      <ChipGroup label={t('todos.detail.status')}>
        <FilterChip active={filters.status === 'all'} onClick={() => onChange({ status: 'all' })}>
          {t('todos.filterLabels.all')}
        </FilterChip>
        {STATUS_ORDER.map(status => (
          <FilterChip key={status} active={filters.status === status} onClick={() => onChange({ status })}>
            {statusLabel(status, t)}
          </FilterChip>
        ))}
      </ChipGroup>
      {allTags.length > 0 && (
        <ChipGroup label={t('todos.detail.tags')}>
          {allTags.map(tag => (
            <FilterChip
              key={tag}
              active={filters.tag === tag}
              onClick={() => onChange({ tag: filters.tag === tag ? 'all' : tag })}
            >
              {`#${tag}`}
            </FilterChip>
          ))}
        </ChipGroup>
      )}
      <label className="todos-date-filter">
        <span className="todos-overline">{t('todos.detail.dueDate')}</span>
        <DateInput
          aria-label={t('todos.detail.dueDate')}
          value={filters.dueDate}
          onChange={dueDate => onChange({ dueDate })}
          className="todos-input"
          isClearable
        />
      </label>
    </div>
  );
}

function ChipGroup({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div role="group" aria-label={label}>
      <span className="todos-overline">{label}</span>
      <div className="todos-chip-row">{children}</div>
    </div>
  );
}

function FilterChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button type="button" className="todos-chip" aria-pressed={active} onClick={onClick}>
      {children}
    </button>
  );
}
