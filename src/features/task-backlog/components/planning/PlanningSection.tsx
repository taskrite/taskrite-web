import React from 'react';
import CalendarMonthOutlined from '@/components/icons/material/CalendarMonthOutlined';
import ExpandMoreRounded from '@/components/icons/material/ExpandMoreRounded';
import { useI18n } from '@/context/LanguageContext';
import type { SprintItem, TaskItem } from '@/features/task-management';
import { translate, type Locale } from '@/i18n';
import type { PlanningBoardActions } from '../../hooks/usePlanningBoardActions';
import type { TaskDrag } from '../../hooks/useTaskDrag';
import type { TaskSelection } from '../../hooks/useTaskSelection';
import type { ProductColumn, SprintSection } from '../../types';
import { createBoardText, createSprintText } from '../../utils/backlogText';
import { isBacklogSection, sprintStatusLabel } from '../../utils/backlogSections';
import { formatShortDate } from '../../utils/dueDate';
import { parseSprintDate } from '../../utils/sprintCalendarModel';
import { summarizeSprintTasks } from '../../utils/sprintPlanningModel';
import { sprintScopeChange } from '../../utils/sprintScope';
import { isTaskDone } from '../../utils/taskWorkflow';
import { BacklogQuickAdd } from '../BacklogQuickAdd';
import { PlanningTaskRow } from './PlanningTaskRow';

const STATUS_TONES: Record<string, string> = { active: 'info', completed: 'success', cancelled: 'danger' };

function formatSprintRange(sprint: SprintItem | undefined, locale: Locale): string {
  if (!sprint?.startDate && !sprint?.endDate) return '';
  const format = (value?: string | null) => {
    const date = parseSprintDate(value?.slice(0, 10));
    return date ? formatShortDate(date, locale) : '—';
  };
  return `${format(sprint.startDate)} – ${format(sprint.endDate)}`;
}

export type SprintCommands = {
  onStartSprint: (sprint: SprintItem) => void;
  onCompleteSprint: (sprint: SprintItem) => void;
  onOpenSprint: (sprint: SprintItem) => void;
};

type PlanningSectionProps = SprintCommands & {
  productId: number;
  section: SprintSection;
  sections: SprintSection[];
  /** Everything loaded for the section, and the part of it the filters let through. */
  tasks: TaskItem[];
  visibleTasks: TaskItem[];
  /** The server's count, once the section has been read. */
  loadedTotal: number | undefined;
  loading: boolean;
  /** Undefined until the user opens or closes the section. */
  expandedByUser: boolean | undefined;
  onToggleExpanded: (expanded: boolean) => void;
  filtered: boolean;
  manualOrder: boolean;
  columns: ProductColumn[];
  today: Date;
  selection: TaskSelection;
  drag: TaskDrag;
  saving: boolean;
  actions: PlanningBoardActions;
  onOpenTask: (task: TaskItem) => void;
  onTaskCreated: () => void;
};

/** One sprint (or the backlog) on the planning board: summary header, task rows and quick add; also a drop target. */
export function PlanningSection({
  productId,
  section,
  sections,
  tasks,
  visibleTasks,
  loadedTotal,
  loading,
  expandedByUser,
  onToggleExpanded,
  filtered,
  manualOrder,
  columns,
  today,
  selection,
  drag,
  saving,
  actions,
  onOpenTask,
  onTaskCreated,
  ...sprintCommands
}: PlanningSectionProps) {
  const { locale } = useI18n();
  const boardText = createBoardText(locale);
  const backlog = isBacklogSection(section);
  const locked = section.status === 'completed';
  const expanded = expandedByUser ?? (section.status === 'active' || backlog || (filtered && visibleTasks.length > 0));
  const totalCount = loadedTotal ?? tasks.length;
  const canReorder = actions.canReorder(section.id);
  const loadingMore = actions.loadingMoreSectionId === section.id;
  const bodyId = `backlog-section-${section.id}`;

  const handleDragOver = (event: React.DragEvent) => {
    if (!drag.taskId || saving || locked) return;
    if (drag.sourceSectionRef.current === section.id && !canReorder) return;
    event.preventDefault();
    drag.setOverSectionId(section.id);
  };
  const handleDragLeave = (event: React.DragEvent) => {
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
    drag.leaveSection(section.id);
    drag.setOverRowKey(null);
  };
  const handleDrop = (event: React.DragEvent) => {
    event.preventDefault();
    void actions.dropOnSection(section);
  };

  const renderTasks = () => {
    if (loading)
      return (
        <div className="backlog-section-empty" role="status">
          {translate(locale, 'auto.taskBacklogPlanner_loadingTasks')}
        </div>
      );
    if (visibleTasks.length > 0)
      return visibleTasks.map((task, index) => (
        <PlanningTaskRow
          key={task.id}
          task={task}
          section={section}
          moveTargets={sections.filter(target => target.id !== section.id)}
          neighbours={canReorder ? { previousId: tasks[index - 1]?.id, nextId: tasks[index + 1]?.id } : null}
          columns={columns}
          today={today}
          selected={selection.taskIds.includes(task.id)}
          onToggleSelected={() => selection.toggle(task.id, section.id)}
          onOpen={() => onOpenTask(task)}
          drag={drag}
          manualOrder={manualOrder}
          saving={saving}
          actions={actions}
        />
      ));
    if (tasks.length > 0)
      return (
        <div className="backlog-section-empty">{translate(locale, 'auto.taskBacklogPlanner_noFilterMatches')}</div>
      );
    return (
      <div className="backlog-section-empty is-dropzone">
        {locked ? translate(locale, 'auto.taskBacklogPlanner_emptyGroup') : boardText('dropHere')}
      </div>
    );
  };

  return (
    <section
      aria-label={section.title}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className="enterprise-task-sprint-card backlog-section"
      data-open={expanded || undefined}
      data-drop={drag.overSectionId === section.id || undefined}
      data-kind={backlog ? 'backlog' : section.status}
    >
      <header className="backlog-section-head">
        <button
          type="button"
          onClick={() => onToggleExpanded(!expanded)}
          aria-expanded={expanded}
          aria-controls={bodyId}
          aria-label={boardText('toggleSection', { name: section.title })}
          className="backlog-section-toggle"
        >
          <ExpandMoreRounded className="backlog-chevron" fontSize="small" aria-hidden="true" />
          <span className="backlog-section-title sprint-task-title">{section.title}</span>
        </button>
        <SectionFacts
          section={section}
          tasks={tasks}
          totalCount={totalCount}
          loaded={!loading && loadedTotal !== undefined}
          matchCount={filtered ? visibleTasks.length : 0}
          columns={columns}
          today={today}
        />
        <SectionActions sprint={section.sprint} saving={saving} {...sprintCommands} />
      </header>

      {expanded ? (
        <div id={bodyId} className="backlog-section-body">
          {section.sprint && (
            <p className="backlog-section-goal">
              <strong>{boardText('goal')}</strong>
              {section.sprint.goal || <span className="backlog-row-muted">{boardText('noGoal')}</span>}
            </p>
          )}
          {renderTasks()}
          {tasks.length < totalCount && !loading ? (
            <div className="backlog-section-more">
              <button type="button" disabled={loadingMore} onClick={() => void actions.loadMore(section)}>
                {loadingMore ? boardText('loading') : boardText('loadMore', { shown: tasks.length, total: totalCount })}
              </button>
            </div>
          ) : null}
          {!locked && !loading ? (
            <BacklogQuickAdd
              productId={productId}
              sprintId={backlog ? null : (section.sprint?.id ?? null)}
              columns={columns}
              locale={locale}
              sectionLabel={section.title}
              onCreated={onTaskCreated}
            />
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

/** Status, dates, progress and warnings of a section, readable while it is closed. */
function SectionFacts({
  section,
  tasks,
  totalCount,
  loaded,
  matchCount,
  columns,
  today,
}: {
  section: SprintSection;
  tasks: TaskItem[];
  totalCount: number;
  loaded: boolean;
  /** Tasks matching the active filters; 0 when nothing is filtered. */
  matchCount: number;
  columns: ProductColumn[];
  today: Date;
}) {
  const { locale } = useI18n();
  const boardText = createBoardText(locale);
  const backlog = isBacklogSection(section);
  const range = formatSprintRange(section.sprint, locale);
  const summary = summarizeSprintTasks(tasks, task => isTaskDone(task, columns), today);
  const added = sprintScopeChange(tasks, section.sprint);

  return (
    <>
      {!backlog && (
        <span className="tr-status-pill" data-tone={STATUS_TONES[section.status] ?? 'neutral'}>
          {sprintStatusLabel(section.status, locale)}
        </span>
      )}
      {range && (
        <span className="backlog-section-meta">
          <CalendarMonthOutlined fontSize="inherit" aria-hidden="true" />
          {range}
        </span>
      )}
      <span className="backlog-section-meta">{boardText('taskCount', { count: totalCount })}</span>
      {matchCount > 0 && (
        <span className="task-column-count">{createSprintText(locale)('matches', { count: matchCount })}</span>
      )}
      {loaded && backlog && summary.totalPoints > 0 && (
        <span className="backlog-section-points">{summary.totalPoints} SP</span>
      )}
      {loaded && !backlog && totalCount > 0 && (
        <span className="backlog-section-progress" title={boardText('pointsTitle')}>
          <span className="backlog-progress-track" aria-hidden="true">
            <span style={{ width: `${summary.progress}%` }} />
          </span>
          <span>{boardText('progress', { value: summary.progress })}</span>
          {summary.totalPoints > 0 && (
            <span className="backlog-section-points">
              {boardText('points', { done: summary.completedPoints, total: summary.totalPoints })}
            </span>
          )}
        </span>
      )}
      {loaded && added.count > 0 && (
        <span className="backlog-flag" data-tone="warning" title={translate(locale, 'ui.sprintScope.headerTitle')}>
          {translate(locale, added.points > 0 ? 'ui.sprintScope.headerFlagPoints' : 'ui.sprintScope.headerFlag', added)}
        </span>
      )}
      {loaded && summary.overdue > 0 && (
        <span className="backlog-flag" data-tone="danger">
          {boardText('overdue', { count: summary.overdue })}
        </span>
      )}
      {loaded && !backlog && summary.unestimated > 0 && (
        <span className="backlog-flag">{boardText('unestimated', { count: summary.unestimated })}</span>
      )}
    </>
  );
}

function SectionActions({
  sprint,
  saving,
  onStartSprint,
  onCompleteSprint,
  onOpenSprint,
}: SprintCommands & { sprint: SprintItem | undefined; saving: boolean }) {
  const { locale } = useI18n();
  return (
    <div className="backlog-section-actions">
      {sprint?.status === 'planned' ? (
        <button type="button" disabled={saving} onClick={() => onStartSprint(sprint)} className="backlog-action">
          {translate(locale, 'auto.taskBacklogPlanner_start')}
        </button>
      ) : null}
      {sprint?.status === 'active' ? (
        <button type="button" disabled={saving} onClick={() => onCompleteSprint(sprint)} className="backlog-action">
          {translate(locale, 'auto.taskBacklogPlanner_complete')}
        </button>
      ) : null}
      {sprint ? (
        <button type="button" onClick={() => onOpenSprint(sprint)} className="backlog-action">
          {createSprintText(locale)('details')}
        </button>
      ) : null}
    </div>
  );
}
