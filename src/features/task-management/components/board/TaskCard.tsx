import { taskAssigneeLabel } from '../../utils/taskAssignee';
import { translate } from '@/i18n';
import React from 'react';
import PopoverMenu from '@/components/ui/PopoverMenu';
import UserAvatar from '@/components/ui/UserAvatar';
import { extractDateOnly, formatTaskCardDueDate, sanitizeDescriptionForPreview } from '../../utils/taskDisplay';
import type { AssigneeOption, ProductColumn, Task, TaskBoardDensity, TaskCardDisplaySettings } from '../../types';
import { taskKey } from '../../utils/taskKey';
import { normalizeTaskTags } from '../../utils/taskTags';
import { PriorityBars } from '@/components/ui/PriorityBars';
import { priorityLabel as formatPriority, taskTypeLabel } from '../../utils/planning/taskPlanning';

type TaskCardProps = {
  task: Task;
  columns: ProductColumn[];
  columnsById?: ReadonlyMap<number, ProductColumn>;
  density?: TaskBoardDensity;
  displaySettings: TaskCardDisplaySettings;
  draggedTaskId?: number | null;
  openTaskMenuId?: number | null;
  theme: 'dark' | 'light' | string;
  locale: string;
  todayIso: string;
  t: (key: string) => string;
  isColumnDone: (column?: ProductColumn | null) => boolean;
  resolveAssigneeOption: (taskLike?: Partial<Task> | null) => AssigneeOption | null;
  getTaskAssigneeAvatarUrl: (taskLike?: Partial<Task> | null) => string | null | undefined;
  onMouseDown: (event: React.MouseEvent, task: Task) => void;
  onMouseUp: (task: Task) => void;
  onToggleMenu: (taskId: number) => void;
  /** Closes the menu without toggling; menu items may already have closed it, and a toggle would reopen it. */
  onCloseMenu?: () => void;
  onOpenDetail: (task: Task) => void;
  onDelete: (task: Task) => void;
  /** Moves the task to another board column (same command as the list view's column picker). */
  onMove?: (task: Task, columnId: number) => void;
  onCopyLink?: (task: Task) => void;
  /** Shown unless the task is already assigned to `currentUserId`. */
  onAssignToMe?: (task: Task) => void;
  /** Takes the task out of its sprint(s) and back to the product backlog. */
  onMoveToBacklog?: (task: Task) => void;
  onDuplicate?: (task: Task) => void;
  currentUserId?: number | null;
  /** False hides the delete action; the server still re-authorizes every delete. */
  canDelete?: boolean;
};

function TaskCard({
  task,
  columns,
  columnsById,
  density = 'comfortable',
  displaySettings,
  draggedTaskId,
  openTaskMenuId,
  theme,
  locale,
  todayIso,
  t,
  isColumnDone,
  resolveAssigneeOption,
  getTaskAssigneeAvatarUrl,
  onMouseDown,
  onMouseUp,
  onToggleMenu,
  onCloseMenu,
  onOpenDetail,
  onDelete,
  onMove,
  onCopyLink,
  onAssignToMe,
  onMoveToBacklog,
  onDuplicate,
  currentUserId,
  canDelete = true,
}: TaskCardProps) {
  const assignedToMe =
    currentUserId != null &&
    (task.assigneeUserId === currentUserId ||
      ((task.assigneeType ?? 'USER') === 'USER' && task.assigneeId === currentUserId));
  const inSprint = Boolean(task.sprintIds?.length || task.sprints?.length || task.sprintId);
  const isDark = theme === 'dark';
  const menuButtonRef = React.useRef<HTMLButtonElement>(null);
  const menuId = React.useId();
  const isMenuOpen = openTaskMenuId === task.id;
  const taskCol =
    (columnsById
      ? columnsById.get(task.productColumnId!)
      : columns.find(column => column.id === task.productColumnId)) ?? null;
  const isInDoneCol = isColumnDone(taskCol);
  const dueDateState = formatTaskCardDueDate(task.dueDate, todayIso, locale, isInDoneCol);
  const dueIso = extractDateOnly(task.dueDate);
  const dueLabel = dueDateState.isOverdue
    ? formatTaskCardDueDate(task.dueDate, todayIso, locale, true).label
    : dueDateState.label;
  const tagList = normalizeTaskTags(task.tags);
  const taskSubtasks = task.subtasks ?? [];
  const commentCount = task.commentCount ?? task.comments?.length ?? 0;
  const attachmentCount = task.attachmentCount ?? task.attachments?.length ?? 0;
  const subtaskCount = task.subtaskCount ?? taskSubtasks.length;
  const completedTaskSubtasks =
    task.completedSubtaskCount ?? taskSubtasks.filter(subtask => subtask.isCompleted).length;
  const taskAssigneeOption = resolveAssigneeOption(task);
  const taskAssigneeAvatarUrl = getTaskAssigneeAvatarUrl(task);
  const descriptionPreview = task.description ? sanitizeDescriptionForPreview(task.description) : '';
  const showDescription = displaySettings.description && descriptionPreview.length > 0;
  const cardPadding = density === 'compact' ? 'pb-2 pl-3 pr-2.5 pt-2.5' : 'pb-3 pl-3.5 pr-3 pt-3';
  const assigneeLabel = taskAssigneeLabel({ ...task, assignee: taskAssigneeOption?.name || task.assignee }, locale);
  const priorityLabel = formatPriority(task.priority, locale);
  const taskType = task.taskType ?? 'task';
  const typeLabel = taskTypeLabel(taskType, locale);

  return (
    <div
      role="presentation"
      data-menu-open={isMenuOpen || undefined}
      // Right-click opens the same task menu as the hover button.
      onContextMenu={event => {
        if ((event.target as Element).closest('a,input,textarea')) return;
        event.preventDefault();
        if (!isMenuOpen) onToggleMenu(task.id);
      }}
      onMouseDown={event => {
        if ((event.target as Element).closest('button:not(.task-card-open)')) return;
        onMouseDown(event, task);
      }}
      onMouseUp={event => {
        if (!(event.target as Element).closest('button:not(.task-card-open)')) onMouseUp(task);
      }}
      data-dragging={draggedTaskId === task.id || undefined}
      className={`enterprise-task-card group relative overflow-hidden rounded-md border transition-colors duration-150 select-none ${
        draggedTaskId === task.id ? 'cursor-grabbing' : 'cursor-pointer'
      } ${'border-slate-200/90 bg-white shadow-[0_12px_28px_-24px_rgba(15,23,42,0.24)] hover:border-slate-300 hover:shadow-[0_18px_36px_-28px_rgba(15,23,42,0.34)] dark:border-slate-800/90 dark:bg-slate-950/58 dark:shadow-[0_12px_30px_-28px_rgba(0,0,0,0.95)] dark:hover:border-slate-700/90 dark:hover:bg-slate-900/90 dark:hover:shadow-[0_12px_30px_-28px_rgba(0,0,0,0.95)]'}`}
      style={{ userSelect: 'none', WebkitUserSelect: 'none' }}
    >
      <div className={`relative ${cardPadding}`}>
        <div className="task-card-context">
          <span className="task-card-type-dot" data-type={taskType} aria-hidden="true" />
          <span className="task-card-key">{taskKey(task.id)}</span>
          <span className="task-card-type-label">· {typeLabel}</span>
          {task.parentTaskTitle && (
            <span
              className="task-card-epic"
              title={`${translate(locale, 'taskPlanning.epic')}: ${task.parentTaskTitle}`}
            >
              <span className="sr-only">{translate(locale, 'taskPlanning.epic')}: </span>
              {task.parentTaskTitle}
            </span>
          )}
        </div>
        <h4>
          <button
            type="button"
            aria-label={`${taskKey(task.id)} ${task.title}`}
            title={task.title}
            className="task-card-open"
            onClick={event => {
              if (event.detail === 0) onOpenDetail(task);
            }}
          >
            <span className="line-clamp-2">{task.title}</span>
          </button>
        </h4>
        <div className="task-card-menu">
          <button
            ref={menuButtonRef}
            id={`${menuId}-trigger`}
            type="button"
            onClick={event => {
              event.stopPropagation();
              onToggleMenu(task.id);
            }}
            onPointerDown={event => event.stopPropagation()}
            onMouseUp={event => event.stopPropagation()}
            onKeyDown={event => event.stopPropagation()}
            className={`inline-flex h-7 w-7 items-center justify-center rounded-md border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500/70 ${isDark ? `border-slate-700/70 text-slate-400 hover:bg-slate-800 hover:text-slate-200 ${isMenuOpen ? 'bg-slate-800 text-slate-200' : 'bg-transparent'}` : `border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-slate-800 ${isMenuOpen ? 'bg-slate-100 text-slate-800' : 'bg-white'}`}`}
            aria-label={translate(locale, 'ui.taskCard.taskMenu')}
            aria-haspopup="menu"
            aria-expanded={isMenuOpen}
            aria-controls={isMenuOpen ? menuId : undefined}
          >
            <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <circle cx="12" cy="5.5" r="1.75" />
              <circle cx="12" cy="12" r="1.75" />
              <circle cx="12" cy="18.5" r="1.75" />
            </svg>
          </button>
          {isMenuOpen && (
            <PopoverMenu
              id={menuId}
              anchor={menuButtonRef.current}
              labelledBy={`${menuId}-trigger`}
              onClose={onCloseMenu ?? (() => onToggleMenu(task.id))}
              items={[
                {
                  key: 'detail',
                  label: t('taskManagement.detail'),
                  icon: (
                    <svg
                      className="h-4 w-4 text-tr-text-tertiary"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth="1.75"
                      aria-hidden="true"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M8 3H5a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-3M14 3h7m0 0v7m0-7L10 14"
                      />
                    </svg>
                  ),
                  onSelect: () => onOpenDetail(task),
                },
                ...(onCopyLink
                  ? [
                      {
                        key: 'copy-link',
                        label: translate(locale, 'ui.taskCardMenu.copyLink'),
                        icon: (
                          <svg
                            className="h-4 w-4 text-tr-text-tertiary"
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                            strokeWidth="1.75"
                            aria-hidden="true"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              d="M10 14a4 4 0 005.66 0l3-3a4 4 0 00-5.66-5.66l-1 1M14 10a4 4 0 00-5.66 0l-3 3a4 4 0 005.66 5.66l1-1"
                            />
                          </svg>
                        ),
                        onSelect: () => onCopyLink(task),
                      },
                    ]
                  : []),
                ...(onAssignToMe && !assignedToMe
                  ? [
                      {
                        key: 'assign-me',
                        label: translate(locale, 'ui.taskCardMenu.assignToMe'),
                        icon: (
                          <svg
                            className="h-4 w-4 text-tr-text-tertiary"
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                            strokeWidth="1.75"
                            aria-hidden="true"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              d="M15.75 7.5a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.5 20.25a7.5 7.5 0 0115 0"
                            />
                          </svg>
                        ),
                        onSelect: () => onAssignToMe(task),
                      },
                    ]
                  : []),
                ...(onDuplicate
                  ? [
                      {
                        key: 'duplicate',
                        label: translate(locale, 'ui.taskCardMenu.duplicate'),
                        icon: (
                          <svg
                            className="h-4 w-4 text-tr-text-tertiary"
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                            strokeWidth="1.75"
                            aria-hidden="true"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              d="M8 8V5a2 2 0 012-2h9a2 2 0 012 2v9a2 2 0 01-2 2h-3M5 8h9a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2v-9a2 2 0 012-2z"
                            />
                          </svg>
                        ),
                        onSelect: () => onDuplicate(task),
                      },
                    ]
                  : []),
                ...(onMoveToBacklog && inSprint
                  ? [
                      {
                        key: 'to-backlog',
                        label: translate(locale, 'ui.taskCardMenu.moveToBacklog'),
                        separated: true,
                        icon: (
                          <svg
                            className="h-4 w-4 text-tr-text-tertiary"
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                            strokeWidth="1.75"
                            aria-hidden="true"
                          >
                            <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h10M4 18h7" />
                          </svg>
                        ),
                        onSelect: () => onMoveToBacklog(task),
                      },
                    ]
                  : []),
                ...(onMove
                  ? columns
                      .filter(column => column.id !== task.productColumnId)
                      .map((column, index) => ({
                        key: `move-${column.id}`,
                        label: translate(locale, 'ui.taskCardMenu.moveTo', { column: column.columnLabel }),
                        separated: index === 0,
                        icon: (
                          <svg
                            className="h-4 w-4 text-tr-text-tertiary"
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                            strokeWidth="1.75"
                            aria-hidden="true"
                          >
                            <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14m-5-5 5 5-5 5" />
                          </svg>
                        ),
                        onSelect: () => onMove(task, column.id),
                      }))
                  : []),
                ...(canDelete
                  ? [
                      {
                        key: 'delete',
                        label: t('taskManagement.delete'),
                        tone: 'danger' as const,
                        separated: true,
                        icon: (
                          <svg
                            className="h-4 w-4"
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                            strokeWidth="1.75"
                            aria-hidden="true"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              d="M6 7h12m-1 0-.867 12.142A2 2 0 0114.138 21H9.862a2 2 0 01-1.995-1.858L7 7m5-3v3m-3 0V4a1 1 0 011-1h4a1 1 0 011 1v3"
                            />
                          </svg>
                        ),
                        onSelect: () => onDelete(task),
                      },
                    ]
                  : []),
              ]}
            />
          )}
        </div>

        {(showDescription || tagList.length > 0) && (
          <div className="task-card-extra">
            {showDescription && task.description && (
              <p className="task-card-description line-clamp-2">{descriptionPreview}</p>
            )}
            {tagList.length > 0 && (
              <div className="task-card-tags">
                {task.branchName && <span data-branch>{task.branchName}</span>}
                {tagList.slice(0, 2).map(tag => (
                  <span key={tag}>#{tag}</span>
                ))}
                {tagList.length > 2 && <span>+{tagList.length - 2}</span>}
              </div>
            )}
          </div>
        )}

        <div className="task-card-footer">
          {displaySettings.priority && (
            <span className="task-priority-icon" data-priority={task.priority} title={priorityLabel}>
              <PriorityBars priority={task.priority} />
              <span>{priorityLabel}</span>
            </span>
          )}
          {displaySettings.dueDate && dueDateState.label && (
            <span className="task-card-due" data-overdue={dueDateState.isOverdue || undefined}>
              <time dateTime={dueIso}>{dueLabel}</time>
              {dueDateState.isOverdue && <span> · {translate(locale, 'ui.taskCard.late')}</span>}
            </span>
          )}
          {displaySettings.subtasks && subtaskCount > 0 && (
            <span
              title={translate(locale, 'taskWorkspace.subtaskProgress', {
                completed: completedTaskSubtasks,
                total: subtaskCount,
              })}
              className="task-card-meta"
            >
              <span aria-hidden="true">
                ☑ {completedTaskSubtasks}/{subtaskCount}
              </span>
              <span className="sr-only">
                {translate(locale, 'taskWorkspace.subtaskProgress', {
                  completed: completedTaskSubtasks,
                  total: subtaskCount,
                })}
              </span>
            </span>
          )}
          {displaySettings.comments && commentCount > 0 && (
            <span
              className="task-card-meta"
              title={translate(locale, 'auto.taskCard_commentsTitle', { count: commentCount })}
            >
              <svg
                aria-hidden="true"
                className="w-3 h-3"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
                />
              </svg>
              <span aria-hidden="true">{commentCount}</span>
              <span className="sr-only">
                {translate(locale, 'auto.taskCard_commentsTitle', { count: commentCount })}
              </span>
            </span>
          )}
          {attachmentCount > 0 && (
            <span
              className="task-card-meta"
              title={translate(locale, 'auto.taskCard_attachmentsTitle', { count: attachmentCount })}
            >
              <svg
                aria-hidden="true"
                className="w-3 h-3"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13"
                />
              </svg>
              <span aria-hidden="true">{attachmentCount}</span>
              <span className="sr-only">
                {translate(locale, 'auto.taskCard_attachmentsTitle', { count: attachmentCount })}
              </span>
            </span>
          )}
          <span className="task-card-footer-end">
            {displaySettings.storyPoints && task.storyPoints != null && (
              <span
                className="task-card-points"
                title={translate(locale, 'taskPlanning.storyPointsTitle', { count: String(task.storyPoints) })}
              >
                <span aria-hidden="true">{task.storyPoints} SP</span>
                <span className="sr-only">
                  {translate(locale, 'taskPlanning.storyPointsTitle', { count: String(task.storyPoints) })}
                </span>
              </span>
            )}
            {displaySettings.assignee && (
              <span className="task-card-assignee" title={assigneeLabel} role="img" aria-label={assigneeLabel}>
                <UserAvatar
                  displayName={taskAssigneeOption?.name || task.assignee}
                  username={taskAssigneeOption?.type === 'USER' ? taskAssigneeOption.username : undefined}
                  profileImageUrl={taskAssigneeAvatarUrl}
                  size="xs"
                  isDark={isDark}
                />
              </span>
            )}
          </span>
        </div>
      </div>
    </div>
  );
}

export default React.memo(TaskCard);
