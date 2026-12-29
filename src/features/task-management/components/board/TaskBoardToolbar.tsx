import React from 'react';
import { translate } from '@/i18n';
import type { ProductColumn, Task } from '../../types';
import { buildActiveFilterChips, clearBoardFilter } from '../../utils/board/boardFilterState';
import type { BoardFilter } from '../../utils/board/boardViews';
import type { TaskBoardAssigneeFilterOption } from '../../utils/board/boardSelectors';
import { epicOptionsFromTasks } from '../../utils/planning/epicProgress';
import { AdvancedFilterMenu } from './AdvancedFilterMenu';
import { AssigneeFilterMenu } from './AssigneeFilterMenu';
import type { ColumnStatusChoice } from './ColumnFormModal';
import { filterTriggerTone } from './filterTriggerTone';

export type TaskBoardToolbarProps = {
  /** Extra controls at the end of the filter row. */
  toolbarExtra?: React.ReactNode;
  assigneeDropdownOpen: boolean;
  setAssigneeDropdownOpen: React.Dispatch<React.SetStateAction<boolean>>;
  assigneeFilterRef: React.RefObject<HTMLDivElement | null>;
  theme: string;
  locale: string;
  t: (key: string, params?: Record<string, string>) => string;
  columns: ProductColumn[];
  filter: BoardFilter;
  setFilter: React.Dispatch<React.SetStateAction<BoardFilter>>;
  filterAssigneeOptions: TaskBoardAssigneeFilterOption[];
  hasActiveFilters: boolean;
  activeFilterCount: number;
  filteredTasks: Task[];
  totalTasksByColumn: Record<number, Task[]>;
  getColumnStatusLabel: (status: ProductColumn['status']) => string;
  columnStatusOptions: ColumnStatusChoice[];
  showBoard: boolean;
  onClearAllFilters: () => void;
};

/** Filter row shared by the board, the list and the timeline. */
export function TaskBoardToolbar({
  toolbarExtra,
  assigneeDropdownOpen,
  setAssigneeDropdownOpen,
  assigneeFilterRef,
  theme,
  locale,
  t,
  columns,
  filter,
  setFilter,
  filterAssigneeOptions,
  hasActiveFilters,
  activeFilterCount,
  filteredTasks,
  totalTasksByColumn,
  getColumnStatusLabel,
  columnStatusOptions,
  showBoard,
  onClearAllFilters,
}: TaskBoardToolbarProps) {
  const [advancedFiltersOpen, setAdvancedFiltersOpen] = React.useState(false);
  const advancedFilterRef = React.useRef<HTMLDivElement | null>(null);
  const activeFilterChips = React.useMemo(
    () =>
      buildActiveFilterChips(filter, {
        locale,
        t,
        columns,
        assigneeOptions: filterAssigneeOptions,
        // Epics referenced by the sprint's tasks; the filter only offers what can match.
        epicOptions: epicOptionsFromTasks(Object.values(totalTasksByColumn).flat()),
        getColumnStatusLabel,
      }),
    [columns, filter, filterAssigneeOptions, getColumnStatusLabel, locale, t, totalTasksByColumn],
  );

  React.useEffect(() => {
    if (!advancedFiltersOpen) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (!advancedFilterRef.current?.contains(event.target as Node)) setAdvancedFiltersOpen(false);
    };

    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, [advancedFiltersOpen]);

  const openMenuAnchor = () => {
    if (assigneeDropdownOpen) return assigneeFilterRef;
    return advancedFiltersOpen ? advancedFilterRef : null;
  };
  const closeOpenMenu = (event: React.KeyboardEvent) => {
    if (event.key !== 'Escape') return;
    const anchor = openMenuAnchor();
    if (!anchor) return;
    event.stopPropagation();
    setAssigneeDropdownOpen(false);
    setAdvancedFiltersOpen(false);
    anchor.current?.querySelector('button')?.focus();
  };

  return (
    <section
      aria-label={t('taskManagement.filters')}
      onKeyDown={closeOpenMenu}
      className={`enterprise-task-board-toolbar sticky top-0 ${assigneeDropdownOpen || advancedFiltersOpen ? 'z-[140]' : 'z-30'} px-3 py-3 border-b backdrop-blur-xl sm:px-5 ${
        theme === 'dark' ? 'bg-slate-950/72 border-slate-800/80' : 'bg-white/88 border-slate-200'
      } shadow-[0_12px_34px_-30px_rgba(15,23,42,0.45)]`}
    >
      <div className="flex flex-col gap-3 xl:flex-row xl:items-start xl:justify-between">
        <div className="task-filter-layout">
          <div className="task-filter-inputs">
            <TaskSearchField theme={theme} locale={locale} t={t} filter={filter} setFilter={setFilter} />
            <AssigneeFilterMenu
              theme={theme}
              locale={locale}
              t={t}
              filter={filter}
              setFilter={setFilter}
              options={filterAssigneeOptions}
              open={assigneeDropdownOpen}
              onToggle={() => {
                setAssigneeDropdownOpen(current => !current);
                setAdvancedFiltersOpen(false);
              }}
              anchorRef={assigneeFilterRef}
            />
          </div>

          <div className="task-filter-controls">
            <button
              type="button"
              onClick={() =>
                setFilter(current => ({
                  ...current,
                  myTasks: !current.myTasks,
                  assignees: current.myTasks ? current.assignees : [],
                }))
              }
              aria-pressed={Boolean(filter.myTasks)}
              className={`task-filter-trigger inline-flex flex-shrink-0 items-center rounded-md border px-2.5 text-xs font-semibold ${filterTriggerTone(theme, Boolean(filter.myTasks))}`}
            >
              {translate(locale, 'taskWorkspace.myTasks')}
            </button>
            <AdvancedFilterMenu
              theme={theme}
              locale={locale}
              filter={filter}
              setFilter={setFilter}
              statusOptions={columnStatusOptions}
              columns={columns}
              // On the board the columns are already on screen; the column filter helps only in the list and timeline.
              showColumnFilter={!showBoard || Boolean(filter.columnId)}
              open={advancedFiltersOpen}
              onToggle={() => {
                setAdvancedFiltersOpen(current => !current);
                setAssigneeDropdownOpen(false);
              }}
              anchorRef={advancedFilterRef}
            />
            {toolbarExtra}
            <span role="status" className="task-filter-count">
              {hasActiveFilters
                ? translate(locale, 'taskWorkspace.filteredSummary', {
                    count: String(filteredTasks.length),
                    filters: String(activeFilterCount),
                  })
                : translate(locale, 'taskWorkspace.taskTotal', { count: String(filteredTasks.length) })}
            </span>
          </div>
          {(activeFilterCount > 0 || filter.assignees.length > 0) && (
            <div className="task-filter-chips">
              {activeFilterChips.map(chip => (
                <button
                  type="button"
                  className="task-filter-chip"
                  title={chip.label}
                  key={chip.key}
                  aria-label={translate(locale, 'taskWorkspace.removeFilter', { value: chip.label })}
                  onClick={() => setFilter(current => clearBoardFilter(current, chip.key))}
                >
                  <span>{chip.label}</span>
                  <span aria-hidden="true">×</span>
                </button>
              ))}
              <button type="button" onClick={onClearAllFilters} className="task-clear-filter">
                {translate(locale, 'taskWorkspace.clearFilters')}
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

type TaskSearchFieldProps = Pick<TaskBoardToolbarProps, 'theme' | 'locale' | 't' | 'filter' | 'setFilter'>;

function TaskSearchField({ theme, locale, t, filter, setFilter }: TaskSearchFieldProps) {
  return (
    <div className="task-filter-search flex min-w-0 items-center gap-2 rounded-md px-3">
      <svg
        className={`h-3.5 w-3.5 flex-shrink-0 ${theme === 'dark' ? 'text-slate-500' : 'text-slate-400'}`}
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth="2"
      >
        <path strokeLinecap="round" strokeLinejoin="round" d="m21 21-4.35-4.35m1.85-5.15a7 7 0 11-14 0 7 7 0 0114 0Z" />
      </svg>
      <input
        type="search"
        aria-label={t('taskManagement.search')}
        placeholder={t('taskManagement.searchPlaceholder')}
        value={filter.search}
        onChange={event => setFilter({ ...filter, search: event.target.value })}
        className={`min-w-0 flex-1 bg-transparent text-sm font-medium outline-none ${theme === 'dark' ? 'text-white placeholder:text-slate-500' : 'text-slate-900 placeholder:text-slate-400'}`}
      />
      {filter.search && (
        <button
          type="button"
          aria-label={translate(locale, 'taskWorkspace.removeFilter', { value: filter.search })}
          onClick={() => setFilter({ ...filter, search: '' })}
          className={`inline-flex h-6.5 w-6.5 items-center justify-center rounded-full transition-colors ${theme === 'dark' ? 'bg-slate-700 text-slate-300 hover:bg-slate-600' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}
        >
          <span aria-hidden="true">×</span>
        </button>
      )}
    </div>
  );
}
