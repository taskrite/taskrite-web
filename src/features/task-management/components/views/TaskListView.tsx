import React from 'react';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { getT } from '@/i18n';
import type { ProductColumn, Task } from '../../types';
import {
  buildListEntries,
  createGroupResolver,
  orderByGroup,
  selectPageEntries,
  sumGroups,
  type TaskListGroup,
  type TaskListGroupBy,
} from '../../utils/taskListRows';
import { formatPickerDate } from '../../utils/taskDisplay';
import { indexTaskColumns, sortWorkspaceTasks, type TaskListSortKey } from '../../utils/taskViewModels';
import { createDueDayFormatter, TaskListCell, type TaskListCellContext } from './TaskListCell';
import { TaskListControls } from './TaskListControls';
import { offeredListFields, type OptionalTaskListField, type TaskListField } from './taskListFields';
import { PAGE_SIZES, TaskListPager } from './TaskListPager';
import { GroupHeaderRow, ShowMoreRow } from './TaskListRows';

export { TaskListControls } from './TaskListControls';
export type { OptionalTaskListField } from './taskListFields';
export type { TaskListGroupBy } from '../../utils/taskListRows';

type TaskListViewProps = {
  theme: 'light' | 'dark';
  tasks: Task[];
  columns: ProductColumn[];
  isTurkish: boolean;
  formatDateSafe: (date: string) => string;
  getColumnStatusLabel: (status: ProductColumn['status']) => string;
  onOpenTask: (task: Task) => void;
  /** Inline edits (ClickUp-style); cells stay read-only when a handler is not given. */
  onChangeColumn?: (task: Task, productColumnId: number) => void | Promise<void>;
  onChangePriority?: (task: Task, priority: Task['priority']) => void | Promise<void>;
  hiddenFields?: OptionalTaskListField[];
  onHiddenFieldsChange?: (fields: OptionalTaskListField[]) => void;
  todayIso?: string;
  /** Controlled grouping; the page shows the group and column controls in its filter row and sets this. */
  groupBy?: TaskListGroupBy;
  onGroupByChange?: (groupBy: TaskListGroupBy) => void;
  /** True when the page renders {@link TaskListControls} itself. */
  hideControls?: boolean;
};

export function TaskListView({
  theme,
  tasks,
  columns,
  isTurkish,
  formatDateSafe,
  getColumnStatusLabel,
  onOpenTask,
  hiddenFields,
  onHiddenFieldsChange,
  todayIso = formatPickerDate(new Date()),
  onChangeColumn,
  onChangePriority,
  groupBy: controlledGroupBy,
  onGroupByChange,
  hideControls = false,
}: TaskListViewProps) {
  const locale = isTurkish ? 'tr' : 'en';
  const t = getT(locale);
  const workspace = getWorkspaceStyles(theme);
  const [sort, setSort] = React.useState<{ key: TaskListSortKey; direction: 'asc' | 'desc' }>({
    key: 'title',
    direction: 'asc',
  });
  const [localHidden, setLocalHidden] = React.useState<OptionalTaskListField[]>([]);
  const hidden = hiddenFields ?? localHidden;
  const setHidden = onHiddenFieldsChange ?? setLocalHidden;
  const columnsById = React.useMemo(() => indexTaskColumns(columns), [columns]);
  const [localGroupBy, setLocalGroupBy] = React.useState<TaskListGroupBy>('column');
  const groupBy = controlledGroupBy ?? localGroupBy;
  const setGroupBy = onGroupByChange ?? setLocalGroupBy;
  const [collapsed, setCollapsed] = React.useState<Record<string, boolean>>({});
  const [expanded, setExpanded] = React.useState<Record<string, boolean>>({});
  const [pageSize, setPageSize] = React.useState<number>(PAGE_SIZES[0]);
  const [page, setPage] = React.useState(0);
  // A new grouping starts with every group in its default state, on the first page.
  const [shownGroupBy, setShownGroupBy] = React.useState(groupBy);
  if (shownGroupBy !== groupBy) {
    setShownGroupBy(groupBy);
    setCollapsed({});
    setExpanded({});
    setPage(0);
  }
  const groupOf = React.useMemo(
    () => createGroupResolver(groupBy, columnsById, locale),
    [columnsById, groupBy, locale],
  );
  // Grouping keeps the chosen sort inside each group.
  const sortedTasks = React.useMemo(
    () => orderByGroup(sortWorkspaceTasks(tasks, columnsById, sort.key, sort.direction), groupOf),
    [columnsById, groupOf, sort, tasks],
  );
  const groupTotals = React.useMemo(() => sumGroups(sortedTasks, groupOf), [groupOf, sortedTasks]);
  const isCollapsed = React.useCallback(
    (group: TaskListGroup) => collapsed[group.key] ?? group.collapsedByDefault,
    [collapsed],
  );
  const entries = React.useMemo(
    () => buildListEntries(sortedTasks, groupOf, { isCollapsed, isExpanded: group => Boolean(expanded[group.key]) }),
    [expanded, groupOf, isCollapsed, sortedTasks],
  );
  const pageCount = Math.max(1, Math.ceil(entries.taskCount / pageSize));
  const currentPage = Math.min(page, pageCount - 1);
  const pageStart = currentPage * pageSize;
  const pageEnd = Math.min(entries.taskCount, pageStart + pageSize);
  const lastPage = currentPage === pageCount - 1;
  const pageEntries = React.useMemo(
    () => selectPageEntries(entries.list, { start: pageStart, end: pageEnd, isLast: lastPage }, isCollapsed),
    [entries, isCollapsed, lastPage, pageEnd, pageStart],
  );
  React.useEffect(() => {
    if (page > pageCount - 1) setPage(pageCount - 1);
  }, [page, pageCount]);
  const offeredFields = offeredListFields(columns, isTurkish, getColumnStatusLabel);
  const visible = offeredFields.filter(field => field.key === 'title' || !hidden.includes(field.key));
  const minWidth = visible.reduce((sum, field) => sum + field.width, 0);
  const label = (field: TaskListField) => t(`taskWorkspace.listColumns.${field}`);
  const formatDueDay = React.useMemo(() => createDueDayFormatter(locale, todayIso), [locale, todayIso]);
  const cellContext: TaskListCellContext = {
    theme,
    locale,
    columns,
    todayIso,
    formatDueDay,
    formatDateSafe,
    getColumnStatusLabel,
    onOpenTask,
    onChangeColumn,
    onChangePriority,
  };
  // Hiding the sorted column falls back to sorting by title.
  if (sort.key !== 'title' && hidden.includes(sort.key as OptionalTaskListField))
    setSort({ key: 'title', direction: 'asc' });
  const selectSort = (key: TaskListSortKey) => {
    setSort(current => ({ key, direction: current.key === key && current.direction === 'asc' ? 'desc' : 'asc' }));
  };

  return (
    <section
      className={`enterprise-task-list-view mx-4 my-4 rounded-md border sm:mx-6 lg:mx-8 ${workspace.surface} ${workspace.border}`}
    >
      {!hideControls && (
        <header className="task-list-heading">
          <TaskListControls
            isTurkish={isTurkish}
            columns={columns}
            getColumnStatusLabel={getColumnStatusLabel}
            groupBy={groupBy}
            onGroupByChange={setGroupBy}
            hidden={hidden}
            onHiddenChange={setHidden}
          />
        </header>
      )}

      <div className="task-list-scroll overflow-auto" role="region" aria-label={t('taskWorkspace.table')} tabIndex={0}>
        <table
          aria-label={t('taskWorkspace.table')}
          style={{ minWidth, tableLayout: 'fixed' }}
          className="enterprise-task-table w-full text-left text-sm"
        >
          <colgroup>
            {visible.map(field => (
              <col key={field.key} style={{ width: field.width }} />
            ))}
          </colgroup>
          <thead>
            <tr>
              {visible.map(field => {
                const key = 'sort' in field ? field.sort : undefined;
                const selected = key === sort.key;
                return (
                  <th
                    key={field.key}
                    scope="col"
                    data-field={field.key}
                    aria-sort={selected ? (sort.direction === 'asc' ? 'ascending' : 'descending') : undefined}
                  >
                    {key ? (
                      <button type="button" className="task-list-sort" onClick={() => selectSort(key)}>
                        {label(field.key)}{' '}
                        <span aria-hidden="true">{selected ? (sort.direction === 'asc' ? '↑' : '↓') : '↕'}</span>
                      </button>
                    ) : (
                      label(field.key)
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {pageEntries.map((entry, position) => {
              if (entry.kind === 'group') {
                const open = !isCollapsed(entry.group);
                return (
                  <GroupHeaderRow
                    key={`group-${entry.group.key}-${position}`}
                    group={entry.group}
                    totals={groupTotals.get(entry.group.key) ?? { count: 0, points: 0 }}
                    open={open}
                    columnSpan={visible.length}
                    locale={locale}
                    onToggle={() => setCollapsed(current => ({ ...current, [entry.group.key]: open }))}
                  />
                );
              }
              if (entry.kind === 'more') {
                return (
                  <ShowMoreRow
                    key={`more-${entry.group.key}`}
                    hidden={entry.hidden}
                    expanded={entry.expanded}
                    columnSpan={visible.length}
                    locale={locale}
                    onToggle={() => setExpanded(current => ({ ...current, [entry.group.key]: !entry.expanded }))}
                  />
                );
              }
              const task = entry.task;
              const column = columnsById.get(task.productColumnId!) ?? null;
              return (
                <tr key={task.id}>
                  {visible.map(field => (
                    <td key={field.key} data-field={field.key}>
                      <TaskListCell field={field.key} task={task} column={column} context={cellContext} />
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {!tasks.length && (
        <p className="task-list-empty" role="status">
          {t('taskWorkspace.noTasks')}
        </p>
      )}
      {tasks.length > 0 && (
        <TaskListPager
          locale={locale}
          grouped={groupBy !== 'none'}
          from={entries.taskCount ? pageStart + 1 : 0}
          to={pageEnd}
          total={entries.taskCount}
          pageSize={pageSize}
          onPageSizeChange={size => {
            setPageSize(size);
            setPage(0);
          }}
          isFirst={currentPage === 0}
          isLast={lastPage}
          onPrevious={() => setPage(currentPage - 1)}
          onNext={() => setPage(currentPage + 1)}
        />
      )}
    </section>
  );
}
