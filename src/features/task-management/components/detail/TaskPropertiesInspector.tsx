import { translate, translateFor } from '@/i18n';
import { STORY_POINT_SCALE } from '../../utils/planning/taskPlanning';
import { isTaskUnassigned, taskAssigneeLabel } from '../../utils/taskAssignee';
import React from 'react';
import DatePicker from '@/components/ui/DatePicker';
import TaskAssigneePopover from './TaskAssigneePopover';
import UserAvatar from '@/components/ui/UserAvatar';
import { getDatePickerFormat, getDatePickerLocale } from '@/lib/format/localeFormatting';
import type { Task } from '../../types';
import { normalizeTaskTags } from '../../utils/taskTags';
import { priorityLabel, TASK_PRIORITIES } from '../../utils/planning/taskPlanning';
import { TaskEstimateCard } from '../planning/TaskEstimateCard';
import { TaskPlanningInspectorFields } from '../planning/TaskPlanningInspectorFields';
import type { TaskDetailDrawerProps } from './TaskDetailDrawer';
const propertyInputClass = (_isDark: boolean) => 'task-property-input';

export default function TaskPropertiesInspector(props: TaskDetailDrawerProps) {
  const {
    selectedTask,
    theme,
    locale,
    t,
    resolveAssigneeOption,
    getTaskAssigneeAvatarUrl,
    selectedTaskSprints,
    availableDetailSprints,
    isEditingAssignee,
    onStartEditAssignee,
    detailAssigneeEditorRef,
    allAssignableOptions,
    tempAssigneeId,
    onSaveAssignee,
    onCancelEditAssignee,
    onSavePriority,
    onSaveStoryPoints,
    onSaveSprints,
    detailDueDateEditorRef,
    isSelectedTaskOverdue,
    parsePickerDate,
    isEditingDueDate,
    tempDueDate,
    formatPickerDate,
    onTempDueDateChange,
    onSaveDueDate,
    shouldPortalDetailDatepicker,
    isCompactDetailLayout,
    onCancelEditDueDate,
    totalTrackedHours,
    formatDateSafe,
    selectedTaskLastUpdated,
    onOpenBranchModalForDetail,
    canLinkTaskBranch = false,
  } = props;
  const isDark = theme === 'dark';
  const [saving, setSaving] = React.useState(false);
  const [saveError, setSaveError] = React.useState(false);
  const mutate = async (action: () => void | Promise<void>) => {
    if (saving) return;
    setSaveError(false);
    setSaving(true);
    try {
      await action();
    } catch {
      setSaveError(true);
    } finally {
      setSaving(false);
    }
  };
  const selectedAssignee = resolveAssigneeOption(selectedTask);
  const assigneeAvatarUrl = getTaskAssigneeAvatarUrl(selectedTask);
  const selectedSprintIds = selectedTask.sprintIds ?? selectedTaskSprints.map(sprint => sprint.id);
  const tags = normalizeTaskTags(selectedTask.tags);
  return (
    <fieldset disabled={saving} aria-busy={saving} className="task-inspector-fields">
      {saving && (
        <p className="task-muted" role="status">
          {translateFor(locale.startsWith('tr'), 'ui.taskPropertiesInspector.saving')}
        </p>
      )}
      {saveError && (
        <p className="text-xs text-rose-500" role="alert">
          {translateFor(locale.startsWith('tr'), 'ui.taskPropertiesInspector.changeCouldNotSaved')}
        </p>
      )}
      <CompactProperty label={translateFor(locale.startsWith('tr'), 'ui.taskPropertiesInspector.assignee')}>
        <button
          type="button"
          onClick={onStartEditAssignee}
          className={`flex min-w-0 items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs font-semibold hover:bg-tr-surface-hover text-tr-text-primary`}
        >
          <UserAvatar
            displayName={selectedAssignee?.name || selectedTask.assignee}
            profileImageUrl={assigneeAvatarUrl}
            size="xs"
            isDark={isDark}
          />
          <span className="truncate">
            {taskAssigneeLabel({ ...selectedTask, assignee: selectedAssignee?.name || selectedTask.assignee }, locale)}
          </span>
        </button>
        {isEditingAssignee ? (
          <div ref={detailAssigneeEditorRef} className="absolute inset-x-0 top-full z-[70] mt-2 text-left">
            <TaskAssigneePopover
              locale={locale}
              isDark={isDark}
              options={allAssignableOptions ?? []}
              selectedPrincipalId={tempAssigneeId ?? selectedTask.assigneePrincipalId ?? null}
              unassignedSelected={isTaskUnassigned(selectedTask)}
              onSelect={option => void mutate(() => onSaveAssignee(option))}
              onClose={onCancelEditAssignee}
            />
          </div>
        ) : null}
      </CompactProperty>
      <CompactProperty label={t('taskManagement.priorityLabel')}>
        <select
          aria-label={t('taskManagement.priorityLabel')}
          value={selectedTask.priority}
          onChange={event => {
            const value = event.target.value as Task['priority'];
            void mutate(() => onSavePriority(value));
          }}
          className={propertyInputClass(isDark)}
        >
          {TASK_PRIORITIES.map(priority => (
            <option key={priority} value={priority}>
              {priorityLabel(priority, locale)}
            </option>
          ))}
        </select>
      </CompactProperty>
      <TaskPlanningInspectorFields
        selectedTask={selectedTask}
        locale={locale}
        onSavePlanning={props.onSavePlanning}
        inputClassName={propertyInputClass(isDark)}
        Row={CompactProperty}
        onMutate={action => void mutate(action)}
      />
      <CompactProperty label={translate(locale, 'ui.taskPropertiesInspector.storyPoints')}>
        <select
          aria-label={translate(locale, 'ui.taskPropertiesInspector.storyPoints')}
          value={selectedTask.storyPoints ?? ''}
          onChange={event => {
            const value = event.target.value ? Number(event.target.value) : null;
            void mutate(() => onSaveStoryPoints(value));
          }}
          className={propertyInputClass(isDark)}
        >
          <option value="">{translate(locale, 'ui.taskPropertiesInspector.storyPointsUnknown')}</option>
          {Array.from(
            new Set([...STORY_POINT_SCALE, ...(selectedTask.storyPoints != null ? [selectedTask.storyPoints] : [])]),
          )
            .sort((a, b) => a - b)
            .map(point => (
              <option key={point} value={point}>
                {point}
              </option>
            ))}
        </select>
      </CompactProperty>
      <CompactProperty label="Sprint">
        <select
          aria-label="Sprint"
          value={selectedSprintIds[0] ?? ''}
          onChange={event => {
            const value = event.target.value ? [Number(event.target.value)] : [];
            void mutate(() => onSaveSprints(value));
          }}
          className={propertyInputClass(isDark)}
        >
          <option value="">{translateFor(locale.startsWith('tr'), 'ui.taskPropertiesInspector.backlog')}</option>
          {[...selectedTaskSprints, ...availableDetailSprints]
            .filter((sprint, index, source) => source.findIndex(item => item.id === sprint.id) === index)
            .map(sprint => (
              <option key={sprint.id} value={sprint.id}>
                {sprint.name}
              </option>
            ))}
        </select>
      </CompactProperty>
      <CompactProperty label={t('taskManagement.dueDateLabel')}>
        <div ref={detailDueDateEditorRef} className={isSelectedTaskOverdue ? 'text-rose-500' : undefined}>
          <DatePicker
            showLeadingIcon={false}
            aria-label={t('taskManagement.dueDateLabel')}
            selected={parsePickerDate(isEditingDueDate ? tempDueDate : selectedTask.dueDate)}
            onChange={(date: Date | null) => {
              const formatted = formatPickerDate(date);
              onTempDueDateChange(formatted);
              onSaveDueDate(formatted);
            }}
            isClearable
            withPortal={shouldPortalDetailDatepicker}
            locale={getDatePickerLocale(locale)}
            dateFormat={getDatePickerFormat(locale)}
            placeholderText="-"
            calendarClassName={
              isDark /* eslint-disable-line no-restricted-syntax -- CSS/library theme hook, not a Tailwind utility */
                ? 'dark-theme'
                : 'light-theme'
            }
            popperClassName="react-datepicker-popper z-[80]"
            popperPlacement={isCompactDetailLayout ? 'bottom' : 'bottom'}
            wrapperClassName="w-full"
            className={propertyInputClass(isDark)}
            onCalendarClose={onCancelEditDueDate}
          />
        </div>
      </CompactProperty>
      {tags.length > 0 && (
        <CompactProperty label={translate(locale, 'ui.taskEditorModal.tags')}>
          <ul className="flex flex-wrap justify-end gap-1" aria-label={translate(locale, 'ui.taskEditorModal.tags')}>
            {tags.map(tag => (
              <li key={tag} className="task-tag-chip max-w-full truncate" title={`#${tag}`}>
                #{tag}
              </li>
            ))}
          </ul>
        </CompactProperty>
      )}

      {(canLinkTaskBranch || selectedTask.branchName) && (
        <CompactProperty label={translate(locale, 'ui.taskPropertiesInspector.development')}>
          {canLinkTaskBranch ? (
            <button type="button" onClick={onOpenBranchModalForDetail} className="task-property-link">
              {selectedTask.branchName || translate(locale, 'ui.taskPropertiesInspector.linkBranch')}
            </button>
          ) : (
            <span className="block truncate font-mono">{selectedTask.branchName}</span>
          )}
        </CompactProperty>
      )}
      <TaskEstimateCard
        selectedTask={selectedTask}
        locale={locale}
        onSavePlanning={props.onSavePlanning}
        trackedHours={totalTrackedHours}
        inputClassName={propertyInputClass(isDark)}
        Row={CompactProperty}
        onMutate={action => void mutate(action)}
      />
      <details className="task-inspector-meta">
        <summary>{translateFor(locale.startsWith('tr'), 'ui.taskPropertiesInspector.recordInformation')}</summary>
        <CompactProperty
          label={translateFor(locale.startsWith('tr'), 'ui.taskPropertiesInspector.created')}
          value={formatDateSafe(selectedTask.createdAt)}
        />
        <CompactProperty
          label={translateFor(locale.startsWith('tr'), 'ui.taskPropertiesInspector.updated')}
          value={selectedTaskLastUpdated ? formatDateSafe(selectedTaskLastUpdated) : '—'}
        />
      </details>
    </fieldset>
  );
}

function CompactProperty({
  label,
  value,
  children,
}: {
  label: string;
  value?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <div className="relative grid grid-cols-[112px_minmax(0,1fr)] items-center gap-3 text-xs">
      <span className={`font-medium text-slate-500`}>{label}</span>
      <div className={`min-w-0 text-right font-semibold text-slate-800 dark:text-slate-200`}>
        {children ?? <span className="block truncate">{value ?? '-'}</span>}
      </div>
    </div>
  );
}
