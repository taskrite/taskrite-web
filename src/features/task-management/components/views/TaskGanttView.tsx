import { getDateLocale, localeFor, translateFor } from '@/i18n';
import React from 'react';
import {
  buildTimelineEntries,
  buildTimelineRows,
  groupRowsByAssignee,
  groupRowsByColumn,
  type TimelineGroupBy,
  type TimelineRow,
} from '../../utils/taskTimelineRows';
import { buildDeadlineTimeline, indexTaskColumns, localDay, type DeliveryState } from '../../utils/taskViewModels';
import type { ProductColumn, Task } from '../../types';
import type { SprintItem } from '../../api/taskData';
import { useMeasuredRows } from '../../hooks/useMeasuredRows';
import { taskKey } from '../../utils/taskKey';
import { taskTypeLabel } from '../../utils/planning/taskPlanning';
import UserAvatar from '@/components/ui/UserAvatar';

export type TaskBoardViewProps = {
  theme: 'light' | 'dark';
  tasks: Task[];
  columns: ProductColumn[];
  isTurkish: boolean;
  formatDateSafe: (dateString: string) => string;
  onOpenTask: (task: Task) => void;
  /** The active sprint: draws its band and end line and counts work due before it ends. */
  sprint?: SprintItem | null;
  /** Empty state actions: create a task (with a due date) or open the list to add dates to existing tasks. */
  onCreateTask?: () => void;
  onShowList?: () => void;
};

/** Days stretch to fill the width like the design; a long range keeps this minimum and scrolls. */
const MIN_DAY_WIDTH = 32;
const LABEL_WIDTH = 380;
const DAY_MS = 86_400_000;
/** Room a date needs to the right of its marker; closer to the edge it is drawn on the left. */
const DATE_LABEL_WIDTH = 160;

/** From this many lines on, the full timeline can be rendered at once instead of row by row while scrolling. */
const VIRTUAL_ROWS_NOTICE = 500;

const STATE_LABEL_KEYS: Record<DeliveryState, string> = {
  done: 'stateDone',
  overdue: 'stateOverdue',
  soon: 'stateSoon',
  planned: 'statePlanned',
};
const LEGEND_STATES: DeliveryState[] = ['planned', 'soon', 'overdue', 'done'];

const isWeekend = (day: Date) => day.getDay() === 0 || day.getDay() === 6;

type TimelineTranslate = (key: string, params?: Record<string, string | number>) => string;

export const TaskGanttView: React.FC<TaskBoardViewProps> = ({
  tasks,
  columns,
  isTurkish,
  onOpenTask,
  sprint,
  onCreateTask,
  onShowList,
}) => {
  const tg = (key: string, params?: Record<string, string | number>) =>
    translateFor(isTurkish, `ui.taskGanttView.${key}`, params as Record<string, string>);
  const locale = getDateLocale(localeFor(isTurkish));
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayTime = today.getTime();
  const columnsById = React.useMemo(() => indexTaskColumns(columns), [columns]);
  const timeline = React.useMemo(() => buildDeadlineTimeline(tasks, todayTime, sprint), [tasks, todayTime, sprint]);
  const { datedTasks, dayCount, days, index, todayIndex, sprintStartIndex, sprintEndIndex } = timeline;
  const [groupBy, setGroupBy] = React.useState<TimelineGroupBy>('status');
  const [openState, setOpenState] = React.useState<Record<string, boolean>>({});
  const [expanded, setExpanded] = React.useState<Record<string, boolean>>({});
  const [allRows, setAllRows] = React.useState(false);
  const scrollRef = React.useRef<HTMLDivElement>(null);
  const [viewportWidth, setViewportWidth] = React.useState(0);
  React.useLayoutEffect(() => {
    const node = scrollRef.current;
    if (!node || typeof ResizeObserver !== 'function') return;
    const measure = () => setViewportWidth(node.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [datedTasks.length > 0]); // eslint-disable-line react-hooks/exhaustive-deps

  const rows = React.useMemo(
    () => buildTimelineRows(datedTasks, columnsById, todayTime, index),
    [datedTasks, columnsById, index, todayTime],
  );
  const groups = React.useMemo(
    () =>
      groupBy === 'assignee' ? groupRowsByAssignee(rows, locale, tg('unassigned')) : groupRowsByColumn(rows, columns),
    [rows, groupBy, columns, locale], // eslint-disable-line react-hooks/exhaustive-deps -- tg changes with the locale only
  );
  const entries = React.useMemo(() => buildTimelineEntries(groups, openState, expanded), [groups, openState, expanded]);
  const rowKeys = React.useMemo(() => entries.map(entry => entry.key), [entries]);
  const virtual = useMeasuredRows(rowKeys, { scrollRef, estimate: 40, enabled: !allRows });
  const sprintEndTime = localDay(sprint?.endDate);
  const counts = React.useMemo(
    () => ({
      overdue: rows.filter(row => row.state === 'overdue').length,
      soon: rows.filter(row => row.state === 'soon').length,
      sprint:
        sprintEndTime != null
          ? rows.filter(row => row.state === 'planned' && row.dueTime <= sprintEndTime).length
          : null,
    }),
    [rows, sprintEndTime],
  );

  const dayWidth =
    viewportWidth > LABEL_WIDTH
      ? Math.max(MIN_DAY_WIDTH, (viewportWidth - LABEL_WIDTH) / Math.max(1, dayCount))
      : MIN_DAY_WIDTH;
  const weekday = new Intl.DateTimeFormat(locale, { weekday: 'short' });
  const month = new Intl.DateTimeFormat(locale, { month: 'short' });
  const dayMonth = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' });
  const shortDate = (time: number) => dayMonth.format(new Date(time));
  const scaleWidth = dayCount * dayWidth;
  const canvasWidth = LABEL_WIDTH + scaleWidth;
  // Open on today rather than the first dated task, which may be weeks back.
  React.useLayoutEffect(() => {
    // Like the design, today sits about a third into the visible days, so recent overdue work stays in view.
    const node = scrollRef.current;
    if (node) node.scrollLeft = Math.max(0, todayIndex * dayWidth - Math.max(0, node.clientWidth - LABEL_WIDTH) / 3);
  }, [todayIndex, datedTasks.length > 0, dayWidth]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <section className="enterprise-task-timeline task-timeline" aria-label={tg('deadlineTimeline')}>
      {datedTasks.length > 0 && (
        <div className="task-timeline-toolbar" role="group" aria-label={tg('summary')}>
          <span className="task-timeline-chip" data-state="overdue">
            <span aria-hidden="true" />
            {tg('overdueCount', { count: counts.overdue })}
          </span>
          <span className="task-timeline-chip" data-state="soon">
            <span aria-hidden="true" />
            {tg('soonCount', { count: counts.soon })}
          </span>
          {counts.sprint != null && (
            <span className="task-timeline-chip" data-state="planned">
              <span aria-hidden="true" />
              {tg('sprintCount', { count: counts.sprint })}
            </span>
          )}
          <label className="task-timeline-group">
            {tg('groupBy')}
            <select
              value={groupBy}
              onChange={event => {
                setGroupBy(event.target.value as TimelineGroupBy);
                setOpenState({});
                setExpanded({});
              }}
            >
              <option value="status">{tg('byStatus')}</option>
              <option value="assignee">{tg('byAssignee')}</option>
            </select>
          </label>
          {entries.length >= VIRTUAL_ROWS_NOTICE && typeof ResizeObserver === 'function' && (
            <button
              type="button"
              className="task-timeline-link"
              aria-pressed={allRows}
              onClick={() => setAllRows(value => !value)}
            >
              {allRows ? tg('scrollableTimeline') : tg('showAllRows')}
            </button>
          )}
        </div>
      )}

      {datedTasks.length ? (
        <div
          ref={scrollRef}
          className="task-timeline-scroll"
          data-virtual-scroll={virtual.enabled ? 'timeline' : undefined}
          style={virtual.enabled ? { maxHeight: '65vh', overflowAnchor: 'none' } : undefined}
          onKeyDownCapture={virtual.onKeyDown}
          onFocusCapture={virtual.onFocusCapture}
        >
          <div className="task-timeline-canvas" style={{ width: canvasWidth }}>
            <div className="task-timeline-head" style={{ gridTemplateColumns: `${LABEL_WIDTH}px ${scaleWidth}px` }}>
              <div className="task-timeline-corner">{tg('task')}</div>
              <div className="task-timeline-scale">
                <div className="task-timeline-band-row">
                  {days.map(
                    (day, offset) =>
                      ((offset === 0 && day.getDate() < 25) || day.getDate() === 1) &&
                      !(
                        sprint &&
                        sprintStartIndex != null &&
                        sprintEndIndex != null &&
                        offset >= sprintStartIndex &&
                        offset <= sprintEndIndex
                      ) && (
                        <span key={`m${offset}`} className="task-timeline-month" style={{ left: offset * dayWidth }}>
                          {month.format(day)}
                        </span>
                      ),
                  )}
                  {sprint && sprintStartIndex != null && sprintEndIndex != null && (
                    <span
                      className="task-timeline-sprint"
                      style={{
                        left: sprintStartIndex * dayWidth,
                        width: (sprintEndIndex - sprintStartIndex + 1) * dayWidth,
                      }}
                    >
                      {tg('sprintBand', {
                        name: sprint.name,
                        range: `${shortDate(localDay(sprint.startDate)!)} – ${shortDate(localDay(sprint.endDate)!)}`,
                      })}
                    </span>
                  )}
                </div>
                <div
                  className="task-timeline-days"
                  style={{ gridTemplateColumns: `repeat(${dayCount}, ${dayWidth}px)` }}
                >
                  {days.map((day, offset) => (
                    <span
                      key={offset}
                      data-weekend={isWeekend(day) || undefined}
                      data-today={offset === todayIndex || undefined}
                      title={day.toLocaleDateString(locale)}
                    >
                      <small>{weekday.format(day)}</small>
                      {day.getDate()}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="task-timeline-body">
              <div aria-hidden="true" className="task-timeline-grid" style={{ left: LABEL_WIDTH, width: scaleWidth }}>
                {days.map(
                  (day, offset) =>
                    isWeekend(day) && <span key={offset} style={{ left: offset * dayWidth, width: dayWidth }} />,
                )}
                {todayIndex >= 0 && todayIndex < dayCount && (
                  <i
                    className="task-timeline-today"
                    style={{ left: (todayIndex + 0.5) * dayWidth }}
                    title={tg('today')}
                  />
                )}
                {sprintEndIndex != null && (
                  <i
                    className="task-timeline-sprint-end"
                    style={{ left: (sprintEndIndex + 1) * dayWidth }}
                    title={tg('sprintEnd')}
                  />
                )}
              </div>
              <div ref={virtual.contentRef as React.Ref<HTMLDivElement>} role="list" aria-label={tg('datedTasks2')}>
                {virtual.rows.map(({ index: position, before }) => {
                  const entry = entries[position];
                  return (
                    <React.Fragment key={entry.key}>
                      {before > 0 && <div aria-hidden="true" style={{ height: before }} />}
                      <div
                        role="listitem"
                        data-virtual-row={entry.key}
                        ref={virtual.rowRef}
                        className="task-timeline-entry"
                      >
                        {entry.kind === 'group' ? (
                          <button
                            type="button"
                            className="task-timeline-group-row"
                            aria-expanded={entry.open}
                            style={{ width: LABEL_WIDTH }}
                            onClick={() => setOpenState(state => ({ ...state, [entry.group.key]: !entry.open }))}
                          >
                            <svg
                              aria-hidden="true"
                              width="12"
                              height="12"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2.4"
                              className="task-timeline-chevron"
                            >
                              <path d="M9 6l6 6-6 6" />
                            </svg>
                            {entry.group.color && (
                              <span
                                aria-hidden="true"
                                className="task-timeline-dot"
                                style={{ background: entry.group.color }}
                              />
                            )}
                            <span className="truncate">{entry.group.label}</span>
                            <span
                              className="task-timeline-muted"
                              aria-label={tg('groupSummary', { count: entry.group.rows.length })}
                            >
                              {entry.group.rows.length}
                            </span>
                          </button>
                        ) : entry.kind === 'more' ? (
                          <button
                            type="button"
                            className="task-timeline-more"
                            style={{ width: LABEL_WIDTH }}
                            onClick={() => setExpanded(state => ({ ...state, [entry.group.key]: !entry.expanded }))}
                          >
                            {entry.expanded ? tg('fewerTasks') : tg('moreTasks', { count: entry.hidden })}
                          </button>
                        ) : (
                          <TimelineTaskRow
                            row={entry.row}
                            isTurkish={isTurkish}
                            todayTime={todayTime}
                            tg={tg}
                            dateLabel={shortDate(entry.row.dueTime)}
                            scaleWidth={scaleWidth}
                            dayWidth={dayWidth}
                            onOpenTask={onOpenTask}
                          />
                        )}
                      </div>
                    </React.Fragment>
                  );
                })}
                {virtual.tail > 0 && <div aria-hidden="true" style={{ height: virtual.tail }} />}
              </div>
            </div>
          </div>
        </div>
      ) : null}
      {datedTasks.length > 0 && <TimelineLegend tg={tg} showSprintEnd={sprintEndIndex != null} />}
      {datedTasks.length === 0 && <TimelineEmptyState tg={tg} onCreateTask={onCreateTask} onShowList={onShowList} />}
    </section>
  );
};

function TimelineLegend({ tg, showSprintEnd }: { tg: TimelineTranslate; showSprintEnd: boolean }) {
  return (
    <div className="task-timeline-legend" aria-label={tg('legend')} role="note">
      {LEGEND_STATES.map(state => (
        <span key={state} data-state={state}>
          <i aria-hidden="true" />
          {tg(STATE_LABEL_KEYS[state])}
        </span>
      ))}
      <span data-state="today">
        <i aria-hidden="true" />
        {tg('today')}
      </span>
      {showSprintEnd && (
        <span data-state="sprint-end">
          <i aria-hidden="true" />
          {tg('sprintEnd')}
        </span>
      )}
      <span className="task-timeline-legend-note">{tg('legendNote')}</span>
    </div>
  );
}

function TimelineEmptyState({
  tg,
  onCreateTask,
  onShowList,
}: { tg: TimelineTranslate } & Pick<TaskBoardViewProps, 'onCreateTask' | 'onShowList'>) {
  const hasActions = Boolean(onCreateTask || onShowList);
  return (
    <div className="task-timeline-empty">
      <p>{tg('noTasksHaveDue')}</p>
      {hasActions && <p className="task-timeline-muted">{tg('emptyHint')}</p>}
      {hasActions && (
        <div className="flex flex-wrap justify-center gap-2">
          {onCreateTask && (
            <button type="button" onClick={onCreateTask} className="task-column-form-button" data-primary>
              {tg('createTask')}
            </button>
          )}
          {onShowList && (
            <button type="button" onClick={onShowList} className="task-column-form-button">
              {tg('showList')}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function TimelineTaskRow({
  row,
  isTurkish,
  todayTime,
  dateLabel,
  scaleWidth,
  dayWidth,
  tg,
  onOpenTask,
}: {
  row: TimelineRow;
  isTurkish: boolean;
  todayTime: number;
  dateLabel: string;
  scaleWidth: number;
  dayWidth: number;
  tg: TimelineTranslate;
  onOpenTask: (task: Task) => void;
}) {
  const { task, state, dayIndex } = row;
  const late = state === 'overdue' ? Math.round((todayTime - row.dueTime) / DAY_MS) : 0;
  const assignee = task.assignee?.trim() || tg('unassigned');
  const type = task.taskType ?? 'task';
  const label = `${dateLabel}${late ? ` · ${tg('lateBy', { days: late })}` : ''}`;
  const markerLeft = (dayIndex + 0.5) * dayWidth;
  const flip = markerLeft > scaleWidth - DATE_LABEL_WIDTH;
  return (
    <button
      type="button"
      className="task-timeline-row"
      data-state={state}
      onClick={() => onOpenTask(task)}
      aria-label={`${taskKey(task.id, task.productId)} ${task.title} · ${tg('dueOn', { date: label })} · ${tg(STATE_LABEL_KEYS[state])}`}
      title={`${taskKey(task.id, task.productId)} · ${task.title} · ${assignee}`}
      style={{ gridTemplateColumns: `${LABEL_WIDTH}px ${scaleWidth}px` }}
    >
      <span className="task-timeline-label">
        <span
          aria-hidden="true"
          className="task-card-type-dot"
          data-type={type}
          title={taskTypeLabel(type, localeFor(isTurkish))}
        />
        <span className="task-card-key">{taskKey(task.id, task.productId)}</span>
        <span className="task-timeline-title">{task.title}</span>
        <span aria-hidden="true" className="task-timeline-avatar">
          <UserAvatar displayName={task.assignee?.trim() || undefined} size="xs" />
        </span>
      </span>
      <span className="task-timeline-track">
        <span aria-hidden="true" className="task-timeline-marker" style={{ left: markerLeft }}>
          {state === 'done' && (
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4">
              <path d="M5 12l5 5L20 7" />
            </svg>
          )}
        </span>
        <span
          aria-hidden="true"
          className="task-timeline-date"
          data-flip={flip || undefined}
          style={flip ? { right: scaleWidth - markerLeft + 12 } : { left: markerLeft + 12 }}
        >
          {label}
        </span>
      </span>
    </button>
  );
}
