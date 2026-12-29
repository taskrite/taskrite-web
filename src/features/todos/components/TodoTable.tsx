import { EnterpriseStatusBadge } from '@/components/layout/EnterpriseShell';
import { useI18n } from '@/context/LanguageContext';
import { useTheme } from '@/context/ThemeContext';
import type { SubTodo, Todo } from '../types';
import type { TodoSort } from '../utils/productivityModel';
import { countChecklist, priorityLabel, statusLabel, statusTone } from '../utils/todoPresentation';
import { ChecklistProgress } from './ChecklistProgress';
import { TodoDeadline } from './TodoDeadline';

const VISIBLE_TAGS = 3;
const SKELETON_ROWS = 5;
const COLUMN_COUNT = 6;
const SORTABLE_COLUMNS: Array<{ sort: TodoSort; labelKey: string; direction: 'ascending' | 'descending' }> = [
  { sort: 'title', labelKey: 'todos.enterprise.title', direction: 'ascending' },
  { sort: 'status', labelKey: 'todos.detail.status', direction: 'ascending' },
  { sort: 'priority', labelKey: 'todos.detail.priority', direction: 'descending' },
  { sort: 'dueDate', labelKey: 'todos.detail.dueDate', direction: 'ascending' },
];

export function TodoTable({
  todos,
  limit,
  isLoading,
  sortBy,
  todayKey,
  selectedId,
  itemsByTodo,
  onSort,
  onSelect,
  onShowMore,
}: {
  todos: Todo[];
  limit: number;
  isLoading: boolean;
  sortBy: TodoSort;
  todayKey: string;
  selectedId: number | null;
  itemsByTodo: Record<number, SubTodo[]>;
  onSort: (sort: TodoSort) => void;
  onSelect: (todoId: number) => void;
  onShowMore: () => void;
}) {
  const { t } = useI18n();

  const renderRows = () => {
    if (isLoading) {
      return Array.from({ length: SKELETON_ROWS }, (_, index) => (
        <tr key={index}>
          <td colSpan={COLUMN_COUNT}>
            <div className="todos-row-skeleton animate-pulse" />
          </td>
        </tr>
      ));
    }
    if (!todos.length) {
      return (
        <tr>
          <td colSpan={COLUMN_COUNT} className="todos-table-empty">
            {t('todosWave.emptyWorkspace')}
          </td>
        </tr>
      );
    }
    return todos
      .slice(0, limit)
      .map(todo => (
        <TodoRow
          key={todo.id}
          todo={todo}
          items={itemsByTodo[todo.id]}
          todayKey={todayKey}
          isSelected={selectedId === todo.id}
          onSelect={() => onSelect(todo.id)}
        />
      ));
  };

  return (
    <div className="todos-list-scroll" tabIndex={0} role="region" aria-label={t('todos.listView')}>
      <table className="todos-table">
        <thead>
          <tr>
            {SORTABLE_COLUMNS.map(({ sort, labelKey, direction }) => (
              <th key={sort} aria-sort={sortBy === sort ? direction : 'none'}>
                <button type="button" onClick={() => onSort(sort)}>
                  {t(labelKey)} <span aria-hidden="true">{sortBy === sort ? '↓' : '↕'}</span>
                </button>
              </th>
            ))}
            <th>{t('todos.enterprise.checklist')}</th>
            <th>{t('todos.detail.tags')}</th>
          </tr>
        </thead>
        <tbody>{renderRows()}</tbody>
      </table>
      {todos.length > limit && (
        <button type="button" className="todos-show-more" onClick={onShowMore}>
          {t('todosWave.showMore', { shown: limit, total: todos.length })}
        </button>
      )}
    </div>
  );
}

function TodoRow({
  todo,
  items,
  todayKey,
  isSelected,
  onSelect,
}: {
  todo: Todo;
  items: SubTodo[] | undefined;
  todayKey: string;
  isSelected: boolean;
  onSelect: () => void;
}) {
  const { theme } = useTheme();
  const { t } = useI18n();
  const nothing = <span className="todos-cell-muted">—</span>;
  return (
    <tr
      onClick={onSelect}
      className="todos-row"
      data-selected={isSelected}
      data-done={todo.status === 'done' || undefined}
    >
      <th scope="row">
        <span className="todos-row-heading">
          <span className="todos-priority-mark" data-priority={todo.priority} aria-hidden="true" />
          <button
            type="button"
            title={todo.title}
            data-todo-detail-trigger={todo.id}
            onClick={event => {
              event.stopPropagation();
              onSelect();
            }}
            className="todos-row-title"
          >
            {todo.title}
          </button>
        </span>
        {todo.description ? <p className="todos-row-desc">{todo.description}</p> : null}
      </th>
      <td>
        <EnterpriseStatusBadge theme={theme} tone={statusTone(todo.status)} dot>
          {statusLabel(todo.status, t)}
        </EnterpriseStatusBadge>
      </td>
      <td className="todos-cell-muted">{priorityLabel(todo.priority, t)}</td>
      <td>{todo.dueDate ? <TodoDeadline todo={todo} todayKey={todayKey} /> : nothing}</td>
      <td>
        <ChecklistProgress counts={countChecklist(todo, items)} empty={nothing} />
      </td>
      <td>
        <span className="todos-tag-list">
          {todo.tags.length
            ? todo.tags.slice(0, VISIBLE_TAGS).map(tag => (
                <span key={tag} className="todos-tag">
                  #{tag}
                </span>
              ))
            : nothing}
        </span>
      </td>
    </tr>
  );
}
