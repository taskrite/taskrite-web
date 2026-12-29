import { translate, translateFor } from '@/i18n';
import { STORY_POINT_SCALE } from '../../utils/planning/taskPlanning';
import {
  normalizeTaskType,
  priorityLabel,
  taskTypeLabel,
  type TaskPriorityLevel,
} from '../../utils/planning/taskPlanning';
import { getDatePickerFormat, getDatePickerLocale } from '@/lib/format/localeFormatting';
import DatePicker from '@/components/ui/DatePicker';
import { useDialogFocus } from '@/hooks/useDialogFocus';
import React from 'react';
import { useEffect, useMemo, useRef, useId } from 'react';

import TaskAssigneeField from './TaskAssigneeField';
import TaskDescriptionEditor from './TaskDescriptionEditor';
import { applyTaskType, TASK_TYPE_CHOICES } from '../../utils/editor/taskTemplates';
import type { SprintItem } from '../../api/taskData';
import type { AssigneeOption, ProductColumn, ProjectUserOption, Task, TeamWorkloadInsight } from '../../types';
import type { QuickCreateValidationErrors } from '../../utils/editor/quickCreateTask';

export type TaskEditorModalProps = {
  projectName?: string;
  editingTask: Task | null;
  formData: Partial<Task>;
  columns: ProductColumn[];
  selectedColumn: ProductColumn | null;
  currentSprint?: SprintItem | null;
  sprints: SprintItem[];
  visibleAssignees: AssigneeOption[];
  projectUsers: ProjectUserOption[];
  recommendedAssignees: TeamWorkloadInsight[];
  selectedAssigneeWorkload: TeamWorkloadInsight | null;
  selectedAssigneeRank: number | null;
  suggestedAssigneeGap: number;
  leastBusyAssignee: TeamWorkloadInsight | null;
  activeStoryPoint: number | null;
  isFormReady: boolean;
  isSaving: boolean;
  createAnother: boolean;
  validationErrors: QuickCreateValidationErrors;
  theme: string;
  locale: string;
  t: (key: string) => string;
  descriptionRef: React.RefObject<HTMLTextAreaElement | null>;
  parsePickerDate: (dateString?: string) => Date | null;
  formatPickerDate: (date: Date | null) => string;
  onClose: () => void;
  onSave: () => void;
  onCreateAnotherChange: (value: boolean) => void;
  onFormDataChange: React.Dispatch<React.SetStateAction<Partial<Task>>>;
};

const storyPointOptions = STORY_POINT_SCALE;
const PRIORITY_ORDER: TaskPriorityLevel[] = ['low', 'medium', 'high', 'critical'];
const PRIORITY_BARS: Record<TaskPriorityLevel, [number, number, number, number]> = {
  low: [1, 0.25, 0.25, 0],
  medium: [1, 1, 0.25, 0],
  high: [1, 1, 1, 0],
  critical: [1, 1, 1, 1],
};

/** Signal bars for a priority: more filled bars mean more urgent; critical adds a dot. */
function PrioritySignal({ priority }: { priority: TaskPriorityLevel }) {
  const [one, two, three, dot] = PRIORITY_BARS[priority];
  return (
    <svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16" className="task-priority-signal">
      <rect x="1.5" y="9" width="3.5" height="5" rx="1" fill="currentColor" opacity={one} />
      <rect x="6" y="6" width="3.5" height="8" rx="1" fill="currentColor" opacity={two} />
      <rect x="10.5" y="3" width="3.5" height="11" rx="1" fill="currentColor" opacity={three} />
      <circle cx="14.5" cy="2" r="1.5" fill="currentColor" opacity={dot} />
    </svg>
  );
}

export default function TaskEditorModal({
  projectName,
  editingTask,
  formData,
  columns,
  currentSprint,
  sprints,
  visibleAssignees,
  projectUsers,
  recommendedAssignees,
  selectedAssigneeWorkload,
  selectedAssigneeRank,
  suggestedAssigneeGap,
  leastBusyAssignee,
  activeStoryPoint,
  isFormReady,
  isSaving,
  createAnother,
  validationErrors,
  theme,
  locale,
  t,
  descriptionRef,
  parsePickerDate,
  formatPickerDate,
  onClose,
  onSave,
  onCreateAnotherChange,
  onFormDataChange,
}: TaskEditorModalProps) {
  const isDark = theme === 'dark';
  const isTurkish = locale.startsWith('tr');
  const activeType = normalizeTaskType(formData.taskType) ?? 'task';
  const typeLabelId = useId();
  const priorityLabelId = useId();
  const pointsLabelId = useId();
  const titleInputRef = useRef<HTMLInputElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useDialogFocus(true, dialogRef, () => {
    if (!isSaving) onClose();
  });
  const overlayHostRef = useRef<HTMLDivElement | null>(null);
  const availableSprints = useMemo(() => sprints.filter(sprint => sprint.id > 0), [sprints]);
  // A disabled primary action must say why; readiness mirrors useTaskEditorInsights.isTaskFormReady.
  const blockedReason = isFormReady
    ? null
    : !formData.title?.trim()
      ? translateFor(isTurkish, 'ui.taskEditorModal.needTitle')
      : !formData.productColumnId
        ? translateFor(isTurkish, 'ui.taskEditorModal.needColumn')
        : translateFor(isTurkish, 'ui.taskEditorModal.needSprint');
  const selectedSprintId =
    Array.isArray(formData.sprintIds) && formData.sprintIds.length > 0
      ? formData.sprintIds[0]
      : (formData.sprintId ?? '');

  const titleEmpty = !formData.title;
  useEffect(() => {
    if (isSaving || !titleEmpty) return;
    const id = window.setTimeout(() => titleInputRef.current?.focus(), 40);
    return () => window.clearTimeout(id);
  }, [isSaving, titleEmpty]);

  const handleDialogKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.nativeEvent.isComposing) return;

    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter' && isFormReady && !isSaving) {
      event.preventDefault();
      onSave();
      return;
    }
  };

  return (
    <div
      className="task-editor-backdrop fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-4 bg-slate-900/[0.45] dark:bg-slate-950/[0.80]"
      onClick={event => {
        if (event.target !== event.currentTarget) return;
        if (!isSaving) onClose();
      }}
      onKeyDown={handleDialogKeyDown}
      role="presentation"
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="quick-create-task-title"
        aria-busy={isSaving}
        className="task-editor-dialog task-create-dialog"
      >
        <header className="task-create-header">
          <div className="min-w-0">
            <h2 id="quick-create-task-title">
              {editingTask ? t('taskManagement.editTask') : t('taskManagement.createTask')}
            </h2>
            <p>
              {[
                projectName,
                availableSprints.find(sprint => sprint.id === Number(selectedSprintId))?.name,
                columns.find(column => column.id === formData.productColumnId)?.columnLabel,
              ]
                .filter(Boolean)
                .join(' · ') || translateFor(isTurkish, 'ui.taskEditorModal.enterTaskDetails')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              if (!isSaving) onClose();
            }}
            disabled={isSaving}
            className="task-column-form-close"
            aria-label={translateFor(isTurkish, 'ui.taskEditorModal.close')}
          >
            <svg
              aria-hidden="true"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
            >
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </header>

        {!editingTask && (
          <div className="task-create-types">
            <span id={typeLabelId} className="task-create-label" data-required>
              {t('taskPlanning.typeLabel')}
            </span>
            <div role="radiogroup" aria-labelledby={typeLabelId} className="task-create-type-options">
              {TASK_TYPE_CHOICES.map(type => (
                <button
                  key={type}
                  type="button"
                  role="radio"
                  aria-checked={activeType === type}
                  data-type={type}
                  disabled={isSaving}
                  onClick={() => onFormDataChange(applyTaskType(formData, type, locale))}
                >
                  <span aria-hidden="true" className="task-create-type-dot" />
                  {taskTypeLabel(type, locale)}
                </button>
              ))}
            </div>
            <span className="task-create-type-hint">{translate(locale, 'ui.taskTemplates.hint')}</span>
          </div>
        )}

        <div className="task-create-scroll">
          <fieldset disabled={isSaving} className="task-create-grid">
            <div className="task-create-main">
              <div>
                <label htmlFor="quick-create-task-name" className="task-create-label" data-required>
                  {t('taskManagement.titleLabel')}
                </label>
                <input
                  id="quick-create-task-name"
                  ref={titleInputRef}
                  type="text"
                  value={formData.title || ''}
                  onChange={event => onFormDataChange({ ...formData, title: event.target.value })}
                  className="task-create-title"
                  data-invalid={validationErrors.title ? true : undefined}
                  placeholder={translateFor(isTurkish, 'ui.taskEditorModal.whatNeedsDone')}
                  aria-invalid={Boolean(validationErrors.title)}
                  aria-describedby={validationErrors.title ? 'task-title-error' : undefined}
                />
                <FieldError id="task-title-error" error={validationErrors.title} />
              </div>
              <TaskDescriptionEditor
                textareaRef={descriptionRef}
                description={formData.description || ''}
                locale={locale}
                t={t}
                onChange={description => onFormDataChange({ ...formData, description })}
              />
            </div>

            <aside className="task-create-aside" aria-label={translate(locale, 'ui.taskEditorModal.properties')}>
              <Field
                label={translateFor(isTurkish, 'ui.taskEditorModal.boardColumn')}
                required
                error={validationErrors.productColumnId}
              >
                <select
                  value={formData.productColumnId || ''}
                  onChange={event =>
                    onFormDataChange({ ...formData, productColumnId: Number(event.target.value) || undefined })
                  }
                  className={`${controlClass(isDark, Boolean(validationErrors.productColumnId))} tr-select`}
                  aria-invalid={Boolean(validationErrors.productColumnId)}
                >
                  <option value="">{t('taskManagement.selectColumnPlaceholder')}</option>
                  {columns.map(column => (
                    <option key={column.id} value={column.id}>
                      {column.columnLabel}
                    </option>
                  ))}
                </select>
              </Field>

              <div className="min-w-0">
                <TaskAssigneeField
                  error={validationErrors.assignee}
                  formData={formData}
                  visibleAssignees={visibleAssignees}
                  projectUsers={projectUsers}
                  recommendedAssignees={recommendedAssignees}
                  selectedAssigneeWorkload={selectedAssigneeWorkload}
                  selectedAssigneeRank={selectedAssigneeRank}
                  suggestedAssigneeGap={suggestedAssigneeGap}
                  leastBusyAssignee={leastBusyAssignee}
                  theme={theme}
                  locale={locale}
                  t={t}
                  onFormDataChange={next => onFormDataChange(next)}
                />
              </div>

              <div className="min-w-0">
                <span id={priorityLabelId} className="task-create-label">
                  {t('taskManagement.priorityLabel')}
                </span>
                <div role="radiogroup" aria-labelledby={priorityLabelId} className="task-create-priorities">
                  {PRIORITY_ORDER.map(priority => (
                    <button
                      key={priority}
                      type="button"
                      role="radio"
                      aria-checked={(formData.priority || 'medium') === priority}
                      data-priority={priority}
                      onClick={() => onFormDataChange({ ...formData, priority })}
                    >
                      <PrioritySignal priority={priority} />
                      {priorityLabel(priority, locale)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="task-create-pair">
                <Field label={t('taskManagement.dueDateLabelModal')} error={validationErrors.dueDate}>
                  <DatePicker
                    portalContainerRef={overlayHostRef}
                    selected={parsePickerDate(formData.dueDate)}
                    onChange={(date: Date | null) => onFormDataChange({ ...formData, dueDate: formatPickerDate(date) })}
                    isClearable
                    locale={getDatePickerLocale(locale)}
                    dateFormat={getDatePickerFormat(locale)}
                    placeholderText="-"
                    calendarClassName={
                      isDark /* eslint-disable-line no-restricted-syntax -- CSS/library theme hook, not a Tailwind utility */
                        ? 'dark-theme'
                        : 'light-theme'
                    }
                    popperClassName="react-datepicker-popper z-[70]"
                    wrapperClassName="w-full"
                    className={controlClass(isDark, Boolean(validationErrors.dueDate))}
                  />
                </Field>
                {/* The hint lives in the form (not a toast) so it never covers the modal's actions. */}
                <Field
                  label="Sprint"
                  error={validationErrors.sprintIds}
                  hint={
                    !editingTask && !currentSprint && !selectedSprintId
                      ? translate(locale, 'ui.taskEditorModal.noActiveSprintHint')
                      : undefined
                  }
                >
                  <select
                    value={selectedSprintId}
                    onChange={event => {
                      const sprintId = event.target.value ? Number(event.target.value) : null;
                      onFormDataChange({ ...formData, sprintId, sprintIds: sprintId ? [sprintId] : [] });
                    }}
                    className={`${controlClass(isDark, Boolean(validationErrors.sprintIds))} tr-select`}
                  >
                    <option value="">{translateFor(isTurkish, 'ui.taskEditorModal.noSprint')}</option>
                    {availableSprints.map(sprint => (
                      <option key={sprint.id} value={sprint.id}>
                        {sprint.name}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>

              <div className="min-w-0">
                <span id={pointsLabelId} className="task-create-label">
                  {translate(locale, 'ui.taskEditorModal.storyPoints')}
                </span>
                <div
                  role="group"
                  aria-labelledby={pointsLabelId}
                  aria-describedby={validationErrors.storyPoints ? 'task-points-error' : undefined}
                  className="task-create-points"
                >
                  {storyPointOptions.map(point => {
                    const active = activeStoryPoint === point;
                    return (
                      <button
                        key={point}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onFormDataChange({ ...formData, storyPoints: active ? null : point })}
                      >
                        {point}
                      </button>
                    );
                  })}
                </div>
                <FieldError id="task-points-error" error={validationErrors.storyPoints} />
              </div>

              <Field
                label={translate(locale, 'ui.taskEditorModal.tags')}
                hint={translate(locale, 'ui.taskEditorModal.tagsHint')}
              >
                <input
                  type="text"
                  value={Array.isArray(formData.tags) ? (formData.tags as string[]).join(', ') : formData.tags || ''}
                  onChange={event => onFormDataChange({ ...formData, tags: event.target.value })}
                  placeholder={translate(locale, 'ui.taskEditorModal.tagsPlaceholder')}
                  maxLength={300}
                  className={controlClass(isDark)}
                />
              </Field>
            </aside>
          </fieldset>
        </div>

        <div ref={overlayHostRef} hidden={isSaving} />
        <footer className="task-create-footer">
          {!editingTask ? (
            <label className="task-create-again">
              <input
                type="checkbox"
                disabled={isSaving}
                checked={createAnother}
                onChange={event => onCreateAnotherChange(event.target.checked)}
              />
              {translateFor(isTurkish, 'ui.taskEditorModal.createAnother')}
            </label>
          ) : (
            <span />
          )}
          {blockedReason && !isSaving ? (
            <p id="task-editor-blocked-reason" className="task-create-blocked">
              {blockedReason}
            </p>
          ) : null}
          <button
            type="button"
            className="task-column-form-button"
            onClick={() => {
              if (!isSaving) onClose();
            }}
            disabled={isSaving}
          >
            {t('taskManagement.cancel')}
          </button>
          <button
            type="button"
            className="task-column-form-button"
            data-primary
            onClick={onSave}
            disabled={!isFormReady || isSaving}
            aria-describedby={blockedReason && !isSaving ? 'task-editor-blocked-reason' : undefined}
          >
            {isSaving
              ? translateFor(isTurkish, 'ui.taskEditorModal.saving')
              : editingTask
                ? t('taskManagement.updateBtn')
                : t('taskManagement.createTask')}
          </button>
        </footer>
      </div>
    </div>
  );
}

function controlClass(isDark: boolean, hasError = false) {
  if (hasError) {
    return `h-10 w-full rounded-md border border-rose-400 px-3 text-sm font-medium outline-none ring-2 ring-rose-500/15 bg-white text-slate-900 dark:bg-slate-950 dark:text-white`;
  }

  return `h-10 w-full rounded-md border px-3 text-sm font-medium outline-none transition-all focus:ring-2 border-slate-200 bg-white text-slate-900 focus:border-sky-400 focus:ring-sky-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:border-sky-500 dark:focus:ring-sky-500/20`;
}

function Field({
  label,
  error,
  hint,
  required = false,
  children,
}: {
  label: string;
  error?: string;
  hint?: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  const id = useId();
  const describedBy = [hint ? `${id}-hint` : '', error ? `${id}-error` : ''].filter(Boolean).join(' ') || undefined;
  return (
    <div className="min-w-0">
      <label id={`${id}-label`} htmlFor={id} className="task-create-label" data-required={required || undefined}>
        {label}
      </label>
      {React.isValidElement<React.InputHTMLAttributes<HTMLInputElement>>(children)
        ? React.cloneElement(children, {
            id,
            ...(children.type === 'div' ? { role: 'group', 'aria-labelledby': `${id}-label` } : {}),
            'aria-invalid': Boolean(error),
            'aria-describedby': describedBy,
          })
        : children}
      {hint && (
        <p id={`${id}-hint`} className="task-create-hint">
          {hint}
        </p>
      )}
      <FieldError id={`${id}-error`} error={error} />
    </div>
  );
}

function FieldError({ error, id }: { error?: string; id?: string }) {
  if (!error) return null;
  return (
    <p id={id} role="alert" className="mt-1.5 text-xs font-semibold text-rose-500">
      {error}
    </p>
  );
}
