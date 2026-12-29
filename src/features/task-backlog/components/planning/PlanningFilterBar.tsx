import React from 'react';
import { useI18n } from '@/context/LanguageContext';
import { useTheme } from '@/context/ThemeContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { translate } from '@/i18n';
import type { ChangeBacklogView } from '../../hooks/useBacklogViewState';
import type { BacklogQueryState } from '../../utils/backlogNavigationState';
import { createBoardText } from '../../utils/backlogText';
import { hasActiveFilters } from '../../utils/taskFilters';

type FilterField = 'priority' | 'status' | 'assignee' | 'readiness' | 'sort';

/** Option values with the translation key of their label, in display order. */
type FilterDefinition<Field extends FilterField> = {
  field: Field;
  labelKey: string;
  hintKey?: string;
  options: ReadonlyArray<readonly [value: BacklogQueryState[Field], labelKey: string]>;
};

const PRIORITY_FILTER: FilterDefinition<'priority'> = {
  field: 'priority',
  labelKey: 'auto.taskBacklogPlanner_allPriority',
  options: [
    ['all', 'auto.taskBacklogPlanner_allPriority'],
    ['critical', 'taskManagement.critical'],
    ['high', 'auto.taskBacklogPlanner_high'],
    ['medium', 'auto.taskBacklogPlanner_medium'],
    ['low', 'auto.taskBacklogPlanner_low'],
  ],
};
const STATUS_FILTER: FilterDefinition<'status'> = {
  field: 'status',
  labelKey: 'auto.taskBacklogPlanner_allStatus',
  options: [
    ['all', 'auto.taskBacklogPlanner_allStatus'],
    ['open', 'auto.taskBacklogPlanner_open'],
    ['done', 'auto.taskBacklogPlanner_done'],
    ['blocked', 'taskWorkspace.blockedOnly'],
  ],
};
const ASSIGNEE_FILTER: FilterDefinition<'assignee'> = {
  field: 'assignee',
  labelKey: 'auto.taskBacklogPlanner_allAssignees',
  options: [
    ['all', 'auto.taskBacklogPlanner_allAssignees'],
    ['assigned', 'auto.taskBacklogPlanner_assigned'],
    ['unassigned', 'auto.taskBacklogPlanner_unassigned'],
  ],
};
const READINESS_FILTER: FilterDefinition<'readiness'> = {
  field: 'readiness',
  labelKey: 'ui.backlogReadiness.label',
  hintKey: 'ui.backlogReadiness.hint',
  options: [
    ['all', 'ui.backlogReadiness.all'],
    ['unestimated', 'ui.backlogReadiness.unestimated'],
    ['ready', 'ui.backlogReadiness.ready'],
    ['notReady', 'ui.backlogReadiness.notReady'],
  ],
};
const SORT_ORDER: FilterDefinition<'sort'> = {
  field: 'sort',
  labelKey: 'auto.taskBacklogPlanner_manualOrder',
  options: [
    ['manual', 'auto.taskBacklogPlanner_manualOrder'],
    ['dueDate', 'auto.taskBacklogPlanner_dueDate'],
    ['priority', 'auto.taskBacklogPlanner_priority'],
    ['storyPoints', 'auto.taskBacklogPlanner_storyPoints'],
  ],
};

export function PlanningFilterBar({
  view,
  changeView,
  onClear,
}: {
  view: BacklogQueryState;
  changeView: ChangeBacklogView;
  onClear: () => void;
}) {
  const { locale } = useI18n();
  const { theme } = useTheme();
  const workspace = getWorkspaceStyles(theme);
  const searchLabel = translate(locale, 'auto.taskBacklogPlanner_searchPlaceholder');

  const renderFilter = <Field extends FilterField>({ field, labelKey, hintKey, options }: FilterDefinition<Field>) => (
    <select
      aria-label={translate(locale, labelKey)}
      title={hintKey && translate(locale, hintKey)}
      value={view[field]}
      onChange={event => changeView(field, event.target.value as BacklogQueryState[Field])}
      className={`h-9 min-w-0 rounded-md border px-3 text-sm ${workspace.inputSoft}`}
    >
      {options.map(([value, optionKey]) => (
        <option key={value} value={value}>
          {translate(locale, optionKey)}
        </option>
      ))}
    </select>
  );

  return (
    <div className={`enterprise-task-toolbar rounded-md border px-3 py-2.5 ${workspace.surface}`}>
      <div className="sprint-planning-filters grid gap-2 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-[minmax(180px,1.6fr)_repeat(5,minmax(110px,1fr))_auto]">
        <input
          aria-label={searchLabel}
          value={view.search}
          onChange={event => changeView('search', event.target.value)}
          placeholder={searchLabel}
          className={`h-9 min-w-0 rounded-md border px-3 text-sm sm:col-span-2 md:col-span-3 xl:col-span-1 ${workspace.inputSoft}`}
        />
        {renderFilter(PRIORITY_FILTER)}
        {renderFilter(STATUS_FILTER)}
        {renderFilter(ASSIGNEE_FILTER)}
        {renderFilter(READINESS_FILTER)}
        {renderFilter(SORT_ORDER)}
        <div className="backlog-filter-actions">
          {hasActiveFilters(view) ? (
            <button type="button" onClick={onClear}>
              {createBoardText(locale)('clearFilters')}
            </button>
          ) : null}
        </div>
      </div>
      {view.sort !== 'manual' ? (
        <p className={`mt-2 text-xs ${workspace.textSecondary}`}>
          {translate(locale, 'auto.taskBacklogPlanner_manualSortDisabled', { sort: view.sort })}
        </p>
      ) : null}
    </div>
  );
}
