import React from 'react';
import { translate } from '@/i18n';
import type { ProductColumn } from '../../types';
import { clearAdvancedFilters, countAdvancedFilters, dueFilterLabels } from '../../utils/board/boardFilterState';
import type { BoardFilter } from '../../utils/board/boardViews';
import { priorityLabel, TASK_PRIORITIES } from '../../utils/planning/taskPlanning';
import { filterTriggerTone } from './filterTriggerTone';

type StatusOption = { value: ProductColumn['status']; label: string };
type FilterGroup = {
  key: 'priority' | 'status' | 'due';
  label: string;
  options: Array<{ value: string; label: string; tone?: string }>;
};

function buildFilterGroups(locale: string, statusOptions: StatusOption[]): FilterGroup[] {
  const all = { value: '', label: translate(locale, 'taskWorkspace.all') };
  const dueLabels = dueFilterLabels(locale);
  return [
    {
      key: 'priority',
      label: translate(locale, 'taskWorkspace.priorityFilter'),
      options: [
        all,
        ...[...TASK_PRIORITIES]
          .reverse()
          .map(priority => ({ value: priority, label: priorityLabel(priority, locale), tone: priority })),
      ],
    },
    {
      key: 'status',
      label: translate(locale, 'taskWorkspace.workflow'),
      options: [all, ...statusOptions.map(({ value, label }) => ({ value, label }))],
    },
    {
      key: 'due',
      label: translate(locale, 'taskWorkspace.dueFilter'),
      options: [
        all,
        ...(['overdue', 'today', 'week', 'none'] as const).map(key => ({ value: key, label: dueLabels[key] })),
      ],
    },
  ];
}

type AdvancedFilterMenuProps = {
  theme: string;
  locale: string;
  filter: BoardFilter;
  setFilter: React.Dispatch<React.SetStateAction<BoardFilter>>;
  statusOptions: StatusOption[];
  columns: ProductColumn[];
  showColumnFilter: boolean;
  open: boolean;
  onToggle: () => void;
  anchorRef: React.RefObject<HTMLDivElement | null>;
};

/** The "Filters" button and its popover: priority, workflow, due date and, where it helps, the board column. */
export function AdvancedFilterMenu({
  theme,
  locale,
  filter,
  setFilter,
  statusOptions,
  columns,
  showColumnFilter,
  open,
  onToggle,
  anchorRef,
}: AdvancedFilterMenuProps) {
  const menuId = React.useId();
  const activeCount = countAdvancedFilters(filter);
  const filterGroups = React.useMemo(() => buildFilterGroups(locale, statusOptions), [locale, statusOptions]);
  return (
    <div className={`task-filter-anchor relative flex-shrink-0 ${open ? 'z-[120]' : 'z-10'}`} ref={anchorRef}>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        className={`task-filter-trigger inline-flex items-center gap-2 rounded-md border px-2.5 text-xs font-semibold ${filterTriggerTone(theme, activeCount > 0)}`}
      >
        <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
          <path strokeLinecap="round" strokeLinejoin="round" d="M3 5h18M6 12h12M10 19h4" />
        </svg>
        {translate(locale, 'taskManagement.filters')}
        {activeCount > 0 ? <span>{activeCount}</span> : null}
      </button>
      {open && (
        <div
          id={menuId}
          role="group"
          aria-label={translate(locale, 'taskManagement.filters')}
          className="task-filter-popover task-filter-menu absolute top-full z-[130] mt-2 rounded-xl border shadow-lg"
        >
          <div className="task-filter-menu-body">
            {filterGroups.map(group => (
              <fieldset key={group.key} className="task-filter-group">
                <legend>{group.label}</legend>
                <div className="task-filter-options">
                  {group.options.map(option => {
                    const selected = (filter[group.key] ?? '') === option.value;
                    return (
                      <button
                        key={option.value || 'all'}
                        type="button"
                        aria-pressed={selected}
                        data-selected={selected ? 'true' : undefined}
                        onClick={() => setFilter(current => ({ ...current, [group.key]: option.value }))}
                      >
                        {option.tone ? (
                          <span aria-hidden="true" className="task-filter-dot" data-tone={option.tone} />
                        ) : null}
                        {option.label}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            ))}
            {showColumnFilter && (
              <label className="task-filter-group">
                <span className="task-filter-group-label">{translate(locale, 'taskWorkspace.boardColumn')}</span>
                <select
                  value={filter.columnId ?? ''}
                  onChange={event =>
                    setFilter({ ...filter, columnId: event.target.value ? Number(event.target.value) : '' })
                  }
                >
                  <option value="">{translate(locale, 'taskWorkspace.all')}</option>
                  {columns.map(column => (
                    <option key={column.id} value={column.id}>
                      {column.columnLabel}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
          <div className="task-filter-menu-footer">
            <span>{translate(locale, 'taskWorkspace.filtersApplyInstantly')}</span>
            <button type="button" disabled={activeCount === 0} onClick={() => setFilter(clearAdvancedFilters)}>
              {translate(locale, 'taskWorkspace.clearAllFilters')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
