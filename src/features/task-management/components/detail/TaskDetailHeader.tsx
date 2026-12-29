import { getDateLocale, localeFor, translateFor } from '@/i18n';
import React from 'react';
import type { TaskDetailDrawerProps } from './TaskDetailDrawer';
import { taskHref, taskKey } from '../../utils/taskKey';
import { formatTimerElapsed, type TaskTimerState } from '../../utils/taskTimer';
import ChatBubbleOutline from '@/components/icons/material/ChatBubbleOutline';
import TaskWatchButton from './TaskWatchButton';
import { taskAssigneeLabel } from '../../utils/taskAssignee';
import { priorityLabel } from '../../utils/planning/taskPlanning';
import { isColumnDoneLike } from '../../utils/taskDisplay';
import { localDay } from '../../utils/taskViewModels';
import { PHONE_QUERY, useMediaQuery } from '../../hooks/useMediaQuery';
// Jira-style status control: the board column is the task's workflow state, so changing it here
// is the same move as dragging the card. Native select keeps keyboard and screen reader behaviour.
function TaskStatusControl({
  columns,
  value,
  fallback,
  tr,
  onChange,
}: {
  columns: TaskDetailDrawerProps['columns'];
  value: number | null;
  fallback?: string;
  tr: boolean;
  onChange: (columnId: number) => void;
}) {
  const [saving, setSaving] = React.useState(false);
  const current = columns.find(column => column.id === value);
  if (!columns.length) return fallback ? <span className="task-status-chip">{fallback}</span> : null;
  // A wrapping <label> folds the option texts into the select's name, so name the select directly.
  return (
    <span className="task-status-control" data-status={current?.status ?? 'todo'}>
      <select
        aria-label={translateFor(tr, 'ui.taskDetailHeader.status')}
        value={value ?? ''}
        disabled={saving}
        aria-busy={saving}
        onChange={async event => {
          const next = Number(event.target.value);
          if (!next || next === value) return;
          setSaving(true);
          try {
            await onChange(next);
          } finally {
            setSaving(false);
          }
        }}
      >
        {value == null && <option value="">{translateFor(tr, 'ui.taskDetailHeader.chooseStatus')}</option>}
        {columns.map(column => (
          <option key={column.id} value={column.id}>
            {column.columnLabel}
          </option>
        ))}
      </select>
      <span aria-hidden="true" className="task-status-caret">
        ▾
      </span>
    </span>
  );
}

/** The drawer also opens over the Backlog; the breadcrumb should name the page the person came from. */
const openedFromBacklog = () =>
  typeof window !== 'undefined' &&
  (window.location.pathname.startsWith('/crm/task-backlog') ||
    (new URLSearchParams(window.location.search).get('returnTo') ?? '').startsWith('/crm/task-backlog'));

/** Rarely used task actions (copy link, share, branch, duplicate, delete) live behind one "⋯" button so the
 *  header keeps only the timer, watch, full page and close. Picking an item closes the menu. */
function TaskMoreMenu({
  tr,
  copyState,
  children,
}: {
  tr: boolean;
  copyState?: 'copied' | 'failed';
  children: React.ReactNode;
}) {
  const ref = React.useRef<HTMLDetailsElement>(null);
  React.useEffect(() => {
    const close = (event: MouseEvent) => {
      if (ref.current?.open && !ref.current.contains(event.target as Node)) ref.current.open = false;
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);
  return (
    <details ref={ref} className="task-more-menu" data-copy-state={copyState}>
      <summary
        className="task-quiet-button"
        aria-label={translateFor(tr, 'ui.taskDetailHeader.moreActions')}
        title={translateFor(tr, 'ui.taskDetailHeader.moreActions')}
      >
        <span aria-hidden="true">⋯</span>
      </summary>
      <div
        role="menu"
        tabIndex={-1}
        aria-label={translateFor(tr, 'ui.taskDetailHeader.moreActions')}
        onClick={event => {
          if ((event.target as HTMLElement).closest('[role="menuitem"]') && ref.current) ref.current.open = false;
        }}
        onKeyDown={event => {
          if (event.key === 'Escape' && ref.current?.open) {
            event.stopPropagation();
            ref.current.open = false;
            ref.current.querySelector('summary')?.focus();
          }
        }}
      >
        {children}
      </div>
    </details>
  );
}

export default function TaskDetailHeader(
  props: TaskDetailDrawerProps & {
    propertiesOpen: boolean;
    onToggleProperties: () => void;
    onCopyBranchName?: () => void;
    branchCopy?: { state: 'copied' | 'failed'; name: string } | null;
    timer?: { state: TaskTimerState | null; now: number; onStart: () => void; onStop: () => void };
  },
) {
  const {
    selectedTask: task,
    productName,
    locale,
    t,
    detailTaskColumn,
    columns,
    onSaveColumnId,
    onSaveTitle,
    onClose,
    onCopyTaskLink,
    onDuplicateTask,
    onDeleteTask,
    variant,
    fullPageHref,
    focusMode,
    onToggleFocusMode,
    propertiesOpen,
    onToggleProperties,
    onCopyBranchName,
    branchCopy,
    timer,
    onShareInChat,
  } = props;
  const phone = useMediaQuery(PHONE_QUERY);
  const tr = locale.startsWith('tr');
  const [draft, setDraft] = React.useState(task.title);
  const cancelBlur = React.useRef(false);
  const dirty = React.useRef(false);
  const draftValue = React.useRef(task.title);
  const draftTaskId = React.useRef(task.id);
  const draftRevision = React.useRef(task.revision);
  const submittedRevision = React.useRef<string | undefined>(undefined);
  React.useEffect(() => {
    if (
      draftTaskId.current !== task.id ||
      !task.revision ||
      !dirty.current ||
      (task.title === draftValue.current &&
        submittedRevision.current !== undefined &&
        task.revision !== submittedRevision.current)
    ) {
      dirty.current = false;
      submittedRevision.current = undefined;
      draftTaskId.current = task.id;
      draftRevision.current = task.revision;
      draftValue.current = task.title;
      setDraft(task.title);
    }
  }, [task.id, task.title, task.revision]);
  const page = variant === 'page';
  return (
    <header className="task-detail-header">
      <div className="task-detail-toolbar">
        <div className="task-breadcrumb">
          <span className="task-brand-mark">T</span>
          <span>{productName || 'TaskRite'}</span>
          <span>/</span>
          <span className="truncate">{t(openedFromBacklog() ? 'sidebar.taskBacklog' : 'sidebar.taskManagement')}</span>
          <span>/</span>
          <span className="task-identifier">{taskKey(task.id, task.productId)}</span>
        </div>
        <div className="task-header-actions">
          {timer &&
            (timer.state?.taskId === task.id ? (
              <button
                type="button"
                className="task-quiet-button task-timer-running"
                onClick={timer.onStop}
                aria-label={translateFor(tr, 'ui.taskTimer.stop')}
                title={translateFor(tr, 'ui.taskTimer.stop')}
              >
                <span aria-hidden="true">■</span>{' '}
                <span className="task-timer-elapsed">{formatTimerElapsed(timer.state.startedAt, timer.now)}</span>
              </button>
            ) : timer.state && timer.state.taskId === null ? (
              <a
                className="task-quiet-button"
                href="/crm/clockwork"
                title={translateFor(tr, 'ui.taskTimer.runningGeneral')}
                aria-label={translateFor(tr, 'ui.taskTimer.runningGeneral')}
              >
                <span aria-hidden="true">◷</span>{' '}
                <span className="task-timer-elapsed">{formatTimerElapsed(timer.state.startedAt, timer.now)}</span>
              </a>
            ) : timer.state && timer.state.taskId !== null ? (
              <a
                className="task-quiet-button"
                href={taskHref(timer.state.taskId, timer.state.productId)}
                title={translateFor(tr, 'ui.taskTimer.runningElsewhere', {
                  task: taskKey(timer.state.taskId, timer.state.productId),
                  title: timer.state.title,
                })}
              >
                <span aria-hidden="true">◷</span>{' '}
                <span className="hidden sm:inline">{taskKey(timer.state.taskId, timer.state.productId)}</span>
              </a>
            ) : (
              <button
                type="button"
                className="task-quiet-button"
                onClick={timer.onStart}
                aria-label={translateFor(tr, 'ui.taskTimer.start')}
                title={translateFor(tr, 'ui.taskTimer.start')}
              >
                <span aria-hidden="true">▶</span>{' '}
                <span className="hidden sm:inline">{translateFor(tr, 'ui.taskTimer.short')}</span>
              </button>
            ))}
          {task.id > 0 && <TaskWatchButton taskId={task.id} locale={locale} />}
          <span className="sr-only" role="status" aria-live="polite">
            {branchCopy
              ? branchCopy.state === 'copied'
                ? translateFor(tr, 'ui.taskDetailHeader.branchCopied', { name: branchCopy.name })
                : translateFor(tr, 'ui.taskDetailHeader.copyFailed')
              : ''}
          </span>
          {(onCopyTaskLink || onShareInChat || onCopyBranchName || onDuplicateTask || onDeleteTask) && (
            <TaskMoreMenu tr={tr} copyState={branchCopy?.state}>
              {onCopyTaskLink && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={onCopyTaskLink}
                  title={`${translateFor(tr, 'ui.taskDetailHeader.copyLink')} (L)`}
                >
                  <span aria-hidden="true">↗</span>
                  {translateFor(tr, 'ui.taskDetailHeader.copyLink')}
                </button>
              )}
              {onShareInChat && (
                <button type="button" role="menuitem" onClick={onShareInChat}>
                  <ChatBubbleOutline fontSize="inherit" aria-hidden="true" />
                  {translateFor(tr, 'ui.chatTaskShare.fromTask')}
                </button>
              )}
              {onCopyBranchName && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={onCopyBranchName}
                  data-copy-state={branchCopy?.state}
                  title={translateFor(tr, 'ui.taskDetailHeader.shortcutsHint')}
                >
                  <span aria-hidden="true">
                    {branchCopy?.state === 'copied' ? '✓' : branchCopy?.state === 'failed' ? '!' : '⑂'}
                  </span>
                  {translateFor(tr, 'ui.taskDetailHeader.copyBranch')}
                </button>
              )}
              {onDuplicateTask && (
                <button type="button" role="menuitem" onClick={onDuplicateTask}>
                  <span aria-hidden="true">⧉</span>
                  {translateFor(tr, 'ui.taskCardMenu.duplicate')}
                </button>
              )}
              {onDeleteTask && (
                <>
                  <hr />
                  <button type="button" role="menuitem" className="task-danger-button" onClick={onDeleteTask}>
                    <span aria-hidden="true">🗑</span>
                    {translateFor(tr, 'ui.taskDetailHeader.deleteTask')}
                  </button>
                </>
              )}
            </TaskMoreMenu>
          )}
          {page ? (
            <>
              <button type="button" className="task-quiet-button" aria-pressed={focusMode} onClick={onToggleFocusMode}>
                {focusMode
                  ? translateFor(tr, 'ui.taskDetailHeader.exitFocus')
                  : translateFor(tr, 'ui.taskDetailHeader.focusMode')}
              </button>
              <button type="button" className="task-quiet-button" onClick={onClose}>
                {translateFor(tr, 'ui.taskDetailHeader.backBoard')}
              </button>
            </>
          ) : (
            <>
              <a
                href={
                  fullPageHref ||
                  (task.productId ? taskHref(task.id, task.productId) : `/crm/task-management?taskId=${task.id}`)
                }
                onClick={onClose}
                className="task-quiet-button"
                title={translateFor(tr, 'ui.taskDetailHeader.openFullPage')}
              >
                <span aria-hidden="true">⤢</span>
                <span className="hidden sm:inline">{translateFor(tr, 'ui.taskDetailHeader.fullPage')}</span>
              </a>
              <button
                type="button"
                onClick={onClose}
                className="task-quiet-button"
                aria-label={translateFor(tr, 'ui.taskDetailHeader.close')}
              >
                ✕
              </button>
            </>
          )}
        </div>
      </div>
      {/* The title is edited in place; on the full page it is also the page heading for screen readers. */}
      {page ? <h1 className="sr-only">{task.title}</h1> : null}
      <input
        aria-label={translateFor(tr, 'ui.taskDetailHeader.taskTitle')}
        className="task-title-input"
        value={draft}
        onFocus={() => {
          if (!dirty.current) draftRevision.current = task.revision;
        }}
        onChange={event => {
          submittedRevision.current = undefined;
          dirty.current = true;
          draftValue.current = event.target.value;
          setDraft(event.target.value);
        }}
        onBlur={() => {
          if (cancelBlur.current) {
            cancelBlur.current = false;
            return;
          }
          const title = draft.trim();
          if (title && title !== task.title) {
            submittedRevision.current = task.revision;
            onSaveTitle(title);
          } else {
            dirty.current = false;
            setDraft(task.title);
          }
        }}
        onKeyDown={event => {
          if (event.key === 'Enter') event.currentTarget.blur();
          if (event.key === 'Escape') {
            dirty.current = false;
            cancelBlur.current = true;
            setDraft(task.title);
            event.stopPropagation();
            event.currentTarget.blur();
          }
        }}
      />
      <div className="task-header-meta">
        <TaskStatusControl
          columns={columns}
          value={task.productColumnId ?? null}
          fallback={detailTaskColumn?.columnLabel}
          tr={tr}
          onChange={onSaveColumnId}
        />
        {!focusMode && (
          <button
            className="task-quiet-button task-properties-toggle"
            type="button"
            aria-expanded={propertiesOpen}
            aria-controls="task-properties"
            onClick={onToggleProperties}
          >
            {translateFor(tr, 'ui.taskDetailHeader.properties')}{' '}
            <span aria-hidden="true">{propertiesOpen ? '−' : '+'}</span>
          </button>
        )}
      </div>
      {phone && !focusMode && (
        <TaskPhoneSummary
          task={task}
          locale={locale}
          tr={tr}
          t={t}
          done={isColumnDoneLike(detailTaskColumn ?? undefined)}
        />
      )}
    </header>
  );
}

/** Phones only (CSS): the four properties people check most, read-only, above the tabs. */
function TaskPhoneSummary({
  task,
  locale,
  tr,
  t,
  done,
}: {
  task: TaskDetailDrawerProps['selectedTask'];
  locale: string;
  tr: boolean;
  t: (key: string) => string;
  done: boolean;
}) {
  const dueTime = localDay(task.dueDate);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const days = dueTime == null ? 0 : Math.round((dueTime - today.getTime()) / 86_400_000);
  const date =
    dueTime == null
      ? ''
      : new Date(dueTime).toLocaleDateString(getDateLocale(localeFor(tr)), { day: 'numeric', month: 'short' });
  const due =
    dueTime == null
      ? translateFor(tr, 'ui.taskDetailHeader.noDue')
      : done
        ? date
        : days < 0
          ? translateFor(tr, 'ui.taskDetailHeader.dueOverdue', { date, days: String(-days) })
          : days === 0
            ? translateFor(tr, 'ui.taskDetailHeader.dueToday', { date })
            : translateFor(tr, 'ui.taskDetailHeader.dueInDays', { date, days: String(days) });
  const dueTone = dueTime == null || done ? undefined : days < 0 ? 'overdue' : days <= 2 ? 'soon' : undefined;
  return (
    <dl className="task-phone-summary" aria-label={translateFor(tr, 'ui.taskDetailHeader.summary')}>
      <div>
        <dt>{translateFor(tr, 'ui.taskPropertiesInspector.assignee')}</dt>
        <dd>{taskAssigneeLabel(task, locale)}</dd>
      </div>
      <div>
        <dt>{t('taskManagement.priorityLabel')}</dt>
        <dd data-priority={task.priority}>{priorityLabel(task.priority, locale)}</dd>
      </div>
      <div>
        <dt>{t('taskManagement.dueDateLabel')}</dt>
        <dd data-tone={dueTone}>{due}</dd>
      </div>
      <div>
        <dt>{translateFor(tr, 'ui.taskPropertiesInspector.storyPoints')}</dt>
        <dd>{task.storyPoints ?? translateFor(tr, 'ui.taskDetailHeader.noPoints')}</dd>
      </div>
    </dl>
  );
}
