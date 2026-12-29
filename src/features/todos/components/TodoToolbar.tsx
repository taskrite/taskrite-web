import { useI18n } from '@/context/LanguageContext';
import type { ViewMode } from '../hooks/useTodoViewMode';
import type { TodoSort } from '../utils/productivityModel';
import { FilterIcon, SearchIcon } from './TodoIcons';

const VIEW_MODES: Array<{ mode: ViewMode; labelKey: string }> = [
  { mode: 'board', labelKey: 'todos.headerMode' },
  { mode: 'list', labelKey: 'todos.listView' },
];
const SORT_OPTIONS: Array<{ sort: TodoSort; labelKey: string }> = [
  { sort: 'dueDate', labelKey: 'todos.detail.dueDate' },
  { sort: 'priority', labelKey: 'todos.detail.priority' },
  { sort: 'recent', labelKey: 'todos.enterprise.recent' },
  { sort: 'status', labelKey: 'todos.detail.status' },
  { sort: 'title', labelKey: 'todos.enterprise.title' },
];

export function TodoToolbar({
  viewMode,
  search,
  sortBy,
  filtersOpen,
  activeFilterCount,
  onViewModeChange,
  onSearchChange,
  onSortChange,
  onToggleFilters,
}: {
  viewMode: ViewMode;
  search: string;
  sortBy: TodoSort;
  filtersOpen: boolean;
  activeFilterCount: number;
  onViewModeChange: (mode: ViewMode) => void;
  onSearchChange: (search: string) => void;
  onSortChange: (sort: TodoSort) => void;
  onToggleFilters: () => void;
}) {
  const { t } = useI18n();
  return (
    <div className="todos-toolbar">
      <div className="todos-segment" role="group" aria-label={t('todosRedesign.toolbar.view')}>
        {VIEW_MODES.map(({ mode, labelKey }) => (
          <button aria-pressed={viewMode === mode} key={mode} type="button" onClick={() => onViewModeChange(mode)}>
            {t(labelKey)}
          </button>
        ))}
      </div>
      <div className="todos-search">
        <SearchIcon />
        <input
          type="search"
          aria-label={t('todos.search')}
          value={search}
          onChange={event => onSearchChange(event.target.value)}
          placeholder={t('todos.search')}
        />
      </div>
      <button
        type="button"
        className="todos-button"
        aria-expanded={filtersOpen}
        aria-controls="todo-filters"
        onClick={onToggleFilters}
      >
        <FilterIcon />
        {t('todosRedesign.toolbar.filters')}
        {activeFilterCount > 0 && (
          <span
            className="todos-badge"
            aria-label={t('todosRedesign.toolbar.activeFilters', { count: activeFilterCount })}
          >
            {activeFilterCount}
          </span>
        )}
      </button>
      <label className="todos-sort">
        <span>{t('todos.enterprise.sortLabel')}</span>
        <select value={sortBy} onChange={event => onSortChange(event.target.value as TodoSort)}>
          {SORT_OPTIONS.map(({ sort, labelKey }) => (
            <option key={sort} value={sort}>
              {t(labelKey)}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
