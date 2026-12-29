import React from 'react';
import { translate, translateFor } from '@/i18n';
import { useViewportContent } from '../../hooks/useViewportContent';
import type { AssigneeOption, ProductColumn, Task, TaskBoardDensity, TaskCardDisplaySettings } from '../../types';
import { markDropPosition, resolveDropPosition, type TaskDropPosition } from '../../utils/board/boardOrdering';
import { MeasuredTaskCards } from './MeasuredTaskCards';
import TaskCard from './TaskCard';

const DONE_COLUMN_PREVIEW = 3;
/** Longer columns render only the cards near the viewport. */
const WINDOWING_MIN_TASKS = 40;
/** The first columns are on screen right away, so they render without waiting for the observer. */
const INITIALLY_VISIBLE_COLUMNS = 4;

export type TaskBoardColumnBodyProps = {
  column: ProductColumn;
  tasks: Task[];
  columns: ProductColumn[];
  density?: TaskBoardDensity;
  cardDisplaySettings: TaskCardDisplaySettings;
  draggedTaskId?: number | null;
  isDragSource: boolean;
  isDraggingTask: boolean;
  openTaskMenuId?: number | null;
  theme: string;
  locale: string;
  todayIso: string;
  t: (key: string) => string;
  isColumnDone: (column?: ProductColumn | null) => boolean;
  resolveAssigneeOption: (taskLike?: Partial<Task> | null) => AssigneeOption | null;
  getTaskAssigneeAvatarUrl: (taskLike?: Partial<Task> | null) => string | null | undefined;
  onDropTask: (columnId: number, position?: TaskDropPosition) => void;
  onTaskMouseDown: (event: React.MouseEvent, task: Task) => void;
  onTaskMouseUp: (task: Task) => void;
  onToggleTaskMenu: (taskId: number) => void;
  onCloseTaskMenu?: () => void;
  onOpenTaskDetail: (task: Task) => void;
  onDeleteTask: (task: Task) => void;
  onMoveTask?: (task: Task, columnId: number) => void;
  onCopyTaskLink?: (task: Task) => void;
  onAssignTaskToMe?: (task: Task) => void;
  onMoveTaskToBacklog?: (task: Task) => void;
  onDuplicateTask?: (task: Task) => void;
  currentUserId?: number | null;
  canDeleteTasks?: boolean;
  isFiltered?: boolean;
  onEmptyAction?: () => void;
  emptyActionLabel?: string;
};

export function TaskBoardEmptyColumnState({
  locale,
  filtered,
  onAction,
  actionLabel,
}: {
  locale: string;
  filtered?: boolean;
  onAction?: () => void;
  actionLabel?: string;
}) {
  return (
    <div className="task-column-empty">
      <p>{translate(locale, filtered ? 'taskWorkspace.emptyFiltered' : 'taskWorkspace.emptyColumn')}</p>
      {onAction && (
        <button type="button" onClick={onAction}>
          {actionLabel}
        </button>
      )}
    </div>
  );
}

type CardHandlers = Pick<
  TaskBoardColumnBodyProps,
  | 'onTaskMouseDown'
  | 'onTaskMouseUp'
  | 'onToggleTaskMenu'
  | 'onOpenTaskDetail'
  | 'onDeleteTask'
  | 'onMoveTask'
  | 'onCopyTaskLink'
  | 'onAssignTaskToMe'
  | 'onMoveTaskToBacklog'
  | 'onDuplicateTask'
  | 'onCloseTaskMenu'
>;

/**
 * Card callbacks with a stable identity: events use the latest committed handlers without invalidating every card
 * on parent updates. Data, locale, theme and resolver props still take part in the normal shallow comparison.
 */
function useStableCardActions(handlers: CardHandlers) {
  const latest = React.useRef(handlers);
  React.useLayoutEffect(() => {
    latest.current = handlers;
  });
  const canCloseMenu = Boolean(handlers.onCloseTaskMenu);
  const canAssignToMe = Boolean(handlers.onAssignTaskToMe);
  const canMoveToBacklog = Boolean(handlers.onMoveTaskToBacklog);
  const canDuplicate = Boolean(handlers.onDuplicateTask);
  const canMove = Boolean(handlers.onMoveTask);
  const canCopyLink = Boolean(handlers.onCopyTaskLink);
  return React.useMemo(
    () => ({
      onMouseDown: (event: React.MouseEvent, task: Task) => latest.current.onTaskMouseDown(event, task),
      onMouseUp: (task: Task) => latest.current.onTaskMouseUp(task),
      onToggleMenu: (id: number) => latest.current.onToggleTaskMenu(id),
      onCloseMenu: canCloseMenu ? () => latest.current.onCloseTaskMenu?.() : undefined,
      onOpenDetail: (task: Task) => latest.current.onOpenTaskDetail(task),
      onDelete: (task: Task) => latest.current.onDeleteTask(task),
      onMove: canMove ? (task: Task, columnId: number) => latest.current.onMoveTask?.(task, columnId) : undefined,
      onCopyLink: canCopyLink ? (task: Task) => latest.current.onCopyTaskLink?.(task) : undefined,
      onAssignToMe: canAssignToMe ? (task: Task) => latest.current.onAssignTaskToMe?.(task) : undefined,
      onMoveToBacklog: canMoveToBacklog ? (task: Task) => latest.current.onMoveTaskToBacklog?.(task) : undefined,
      onDuplicate: canDuplicate ? (task: Task) => latest.current.onDuplicateTask?.(task) : undefined,
    }),
    [canMove, canCopyLink, canAssignToMe, canMoveToBacklog, canDuplicate, canCloseMenu],
  );
}

export function TaskBoardColumnBody({
  column,
  tasks,
  columns,
  density = 'comfortable',
  cardDisplaySettings,
  draggedTaskId,
  isDragSource,
  isDraggingTask,
  openTaskMenuId,
  theme,
  locale,
  todayIso,
  t,
  isColumnDone,
  resolveAssigneeOption,
  getTaskAssigneeAvatarUrl,
  onDropTask,
  onTaskMouseDown,
  onTaskMouseUp,
  onToggleTaskMenu,
  onCloseTaskMenu,
  onOpenTaskDetail,
  onDeleteTask,
  onMoveTask,
  onCopyTaskLink,
  onAssignTaskToMe,
  onMoveTaskToBacklog,
  onDuplicateTask,
  currentUserId,
  canDeleteTasks = true,
  isFiltered,
  onEmptyAction,
  emptyActionLabel,
}: TaskBoardColumnBodyProps) {
  // Finished work matters less on the board: a done column shows its first cards and folds the rest.
  const [expanded, setExpanded] = React.useState(false);
  const collapsible = !isFiltered && isColumnDone(column) && tasks.length > DONE_COLUMN_PREVIEW;
  const shownTasks = collapsible && !expanded ? tasks.slice(0, DONE_COLUMN_PREVIEW) : tasks;
  const pinned =
    isDragSource ||
    ((draggedTaskId != null || openTaskMenuId != null) &&
      tasks.some(task => task.id === draggedTaskId || task.id === openTaskMenuId));
  const viewport = useViewportContent(
    tasks.length >= WINDOWING_MIN_TASKS,
    columns.indexOf(column) < INITIALLY_VISIBLE_COLUMNS,
    pinned,
  );
  const columnsById = React.useMemo(() => {
    const index = new Map<number, ProductColumn>();
    for (const item of columns) {
      // Match Array.find: first duplicate wins and NaN never matches.
      if (!Number.isNaN(item.id) && !index.has(item.id)) index.set(item.id, item);
    }
    return index;
  }, [columns]);
  const actions = useStableCardActions({
    onTaskMouseDown,
    onTaskMouseUp,
    onToggleTaskMenu,
    onOpenTaskDetail,
    onDeleteTask,
    onMoveTask,
    onCopyTaskLink,
    onAssignTaskToMe,
    onMoveTaskToBacklog,
    onDuplicateTask,
    onCloseTaskMenu,
  });
  // Insertion marker while a card is dragged over this column; DOM-only so cards never re-render on pointer moves.
  const bodyRef = viewport.ref;
  React.useEffect(() => {
    const body = bodyRef.current;
    if (!isDraggingTask && body) markDropPosition(body, null);
  }, [bodyRef, isDraggingTask]);
  return (
    // A scrollable column must be reachable by keyboard to scroll it; the mouse handlers only track drag-and-drop position.
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions -- scrollable column: keyboard users focus it to scroll.
    <div
      ref={viewport.ref}
      // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- scrollable column must be keyboard-focusable to scroll.
      tabIndex={viewport.supported ? 0 : undefined}
      role={viewport.supported ? 'group' : undefined}
      aria-label={
        viewport.supported
          ? `${column.columnLabel}: ${tasks.length} ${translateFor(locale.startsWith('tr'), 'ui.taskBoardChrome.tasks')}`
          : undefined
      }
      onFocusCapture={viewport.onFocusCapture}
      onBlurCapture={viewport.onBlurCapture}
      onScroll={viewport.onScroll}
      onMouseMove={
        isDraggingTask
          ? event =>
              markDropPosition(
                event.currentTarget,
                resolveDropPosition(event.currentTarget, event.clientY, draggedTaskId ?? null),
              )
          : undefined
      }
      onMouseLeave={isDraggingTask ? event => markDropPosition(event.currentTarget, null) : undefined}
      onMouseUp={event => {
        if (!isDraggingTask) {
          onDropTask(column.id);
          return;
        }
        const position = resolveDropPosition(event.currentTarget, event.clientY, draggedTaskId ?? null);
        markDropPosition(event.currentTarget, null);
        onDropTask(column.id, position);
      }}
      data-drop-target={(isDraggingTask && !isDragSource) || undefined}
      style={{ overflowAnchor: 'none' }}
      className={`task-column-body min-h-[5rem] flex-1 ${density === 'compact' ? 'p-2' : 'p-2.5'} overflow-y-auto bg-slate-50/95 dark:bg-slate-950/26`}
    >
      {tasks.length > 0 ? (
        <>
          <MeasuredTaskCards
            tasks={shownTasks}
            scrollRef={viewport.ref}
            compact={density === 'compact'}
            visible={viewport.visible}
            locale={locale}
            placeholderHeight={viewport.extent}
            pinned={[draggedTaskId, openTaskMenuId].filter((id): id is number => id != null).map(String)}
          >
            {task => (
              <TaskCard
                key={task.id}
                task={task}
                columns={columns}
                columnsById={columnsById}
                density={density}
                displaySettings={cardDisplaySettings}
                draggedTaskId={draggedTaskId === task.id ? task.id : null}
                openTaskMenuId={openTaskMenuId === task.id ? task.id : null}
                theme={theme}
                locale={locale}
                todayIso={todayIso}
                t={t}
                isColumnDone={isColumnDone}
                resolveAssigneeOption={resolveAssigneeOption}
                getTaskAssigneeAvatarUrl={getTaskAssigneeAvatarUrl}
                canDelete={canDeleteTasks}
                currentUserId={currentUserId}
                {...actions}
              />
            )}
          </MeasuredTaskCards>
          {collapsible && (
            <button
              type="button"
              className="task-column-more"
              aria-expanded={expanded}
              onClick={() => setExpanded(value => !value)}
            >
              {expanded
                ? translate(locale, 'taskWorkspace.showFewerTasks')
                : translate(locale, 'taskWorkspace.showMoreTasks', { count: tasks.length - DONE_COLUMN_PREVIEW })}
            </button>
          )}
        </>
      ) : (
        <TaskBoardEmptyColumnState
          locale={locale}
          filtered={isFiltered}
          onAction={onEmptyAction}
          actionLabel={emptyActionLabel}
        />
      )}
    </div>
  );
}
