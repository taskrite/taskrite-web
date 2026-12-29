import React from 'react';
import { PageHeader, PageTabs } from '@/components/layout/EnterpriseShell';
import { buildTaskWorkspaceToolbarModel } from '../../utils/viewModels';
import { translateFor } from '@/i18n';

type TaskWorkspaceToolbarProps = Parameters<typeof buildTaskWorkspaceToolbarModel>[0] & {
  theme: 'light' | 'dark';
  title: string;
  activeView: string;
  onChangeView: (id: string) => void;
  onOpenSprint: () => void;
  onCreateTask?: () => void;
  /** Saved views and the "more" menu, shown at the right end of the view tabs. */
  tabsTrailing?: React.ReactNode;
};

export default function TaskWorkspaceToolbar({
  theme,
  productName,
  currentSprint,
  hasPlannedSprint,
  filteredTaskCount,
  isTurkish,
  plannedPoints,
  completedPoints,
  title,
  activeView,
  onChangeView,
  onOpenSprint,
  onCreateTask,
  tabsTrailing,
}: TaskWorkspaceToolbarProps) {
  const model = buildTaskWorkspaceToolbarModel({
    productName,
    currentSprint,
    hasPlannedSprint,
    filteredTaskCount,
    isTurkish,
    plannedPoints,
    completedPoints,
  });

  return (
    <>
      <PageHeader
        theme={theme}
        className="task-workspace-header"
        breadcrumb={[model.projectLabel, title]}
        title={title}
        meta={
          <div className="task-sprint-line">
            <span className="task-sprint-name" data-active={currentSprint ? 'true' : 'false'}>
              <span aria-hidden="true" className="task-sprint-dot" />
              {model.sprintLabel}
            </span>
            {(model.sprintRangeLabel || model.sprintDaysLabel) && (
              <span className="task-sprint-range">
                {model.sprintRangeLabel}
                {model.sprintRangeLabel && model.sprintDaysLabel && ' · '}
                {model.sprintDaysLabel && (
                  <strong data-tone={model.sprintDaysTone} className="task-sprint-days">
                    {model.sprintDaysLabel}
                  </strong>
                )}
              </span>
            )}
            {model.sprintProgressLabel && (
              <span className="task-sprint-progress">
                <span
                  role="img"
                  aria-label={model.sprintProgressAria ?? undefined}
                  className="task-sprint-progress-track"
                >
                  <span className="task-sprint-progress-fill" style={{ width: `${model.sprintProgressPercent}%` }} />
                </span>
                <span aria-hidden="true">{model.sprintProgressLabel}</span>
              </span>
            )}
            {model.sprintCapacityLabel && model.sprintOverCapacity && (
              <span
                data-tone="overdue"
                className="task-sprint-days"
                title={translateFor(isTurkish, 'ui.taskBoardWorkspace.overCapacityHint')}
              >
                {model.sprintCapacityLabel}
              </span>
            )}
            {model.sprintGoal && (
              <span className="task-sprint-goal" title={model.sprintGoal}>
                {translateFor(isTurkish, 'taskPlanning.sprintGoal')}: {model.sprintGoal}
              </span>
            )}
          </div>
        }
        actions={[
          {
            label: model.sprintActionLabel,
            onClick: onOpenSprint,
            variant: 'secondary',
            icon: (
              <svg
                aria-hidden="true"
                className="h-3.5 w-3.5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth="2"
              >
                <rect x="3" y="5" width="18" height="16" rx="2" />
                <path d="M16 3v4M8 3v4M3 10h18" />
              </svg>
            ),
          },
          ...(onCreateTask
            ? [
                {
                  label: model.newTaskLabel,
                  onClick: onCreateTask,
                  variant: 'primary' as const,
                  icon: (
                    <svg
                      aria-hidden="true"
                      className="h-3.5 w-3.5"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth="2.4"
                    >
                      <path d="M12 5v14M5 12h14" />
                    </svg>
                  ),
                },
              ]
            : []),
        ]}
      />
      <PageTabs theme={theme} activeId={activeView} onChange={onChangeView} tabs={model.tabs} trailing={tabsTrailing} />
    </>
  );
}
