import { translate } from '@/i18n';
import { STORY_POINT_SCALE } from '@/features/task-management/utils/planning/taskPlanning';
import React from 'react';
import { Dialog, DialogPanel, DialogTitle } from '@headlessui/react';
import type { SupportTicket } from '../../types';
import { DateInput } from '@/components/ui/DatePicker';
import { Link } from 'react-router-dom';
import { useConversionTargets } from '../../hooks/useConversionTargets';
import { taskHref, taskKey } from '@/features/task-management/utils/taskKey';
import { localizeDefaultColumnLabel } from '@/features/task-management/utils/board/columnLabels';

export type ConvertTaskFormState = {
  title: string;
  description: string;
  priority: string;
  dueDate: string;
  storyPoints: string;
  /** Empty strings keep the server defaults (ticket assignee, default column, backlog). */
  assigneeUserId: string;
  productColumnId: string;
  sprintId: string;
};

export type ConvertedTask = { id: number; title: string; productId: number };

type ConvertTicketToTaskModalProps = {
  convertTaskForm: ConvertTaskFormState;
  convertingToTask: boolean;
  isDark: boolean;
  locale: string;
  modalField: string;
  modalLabel: string;
  modalShell: string;
  nativeOptionStyle: React.CSSProperties;
  nativeSelectThemeStyle: React.CSSProperties;
  onClose: () => void;
  onSubmit: (event: React.FormEvent) => void;
  selectedTicket: SupportTicket;
  setConvertTaskForm: React.Dispatch<React.SetStateAction<ConvertTaskFormState>>;
  productId: number | null | undefined;
  /** Set after a successful conversion: the dialog then shows a link to the new task. */
  createdTask?: ConvertedTask | null;
};

export default function ConvertTicketToTaskModal({
  convertTaskForm,
  convertingToTask,
  locale,
  modalField,
  modalLabel,
  modalShell,
  nativeOptionStyle,
  nativeSelectThemeStyle,
  onClose,
  onSubmit,
  selectedTicket,
  setConvertTaskForm,
  productId,
  createdTask,
}: ConvertTicketToTaskModalProps) {
  const targets = useConversionTargets(productId);
  const fieldClass = `w-full appearance-none rounded-lg px-3.5 py-2.5 text-sm transition focus:outline-none ${modalField}`;
  return (
    <Dialog
      open
      onClose={() => {
        if (!convertingToTask) onClose();
      }}
      className="fixed inset-0 z-[70] flex items-center justify-center p-4"
    >
      <div aria-hidden="true" className="fixed inset-0 backdrop-blur-md bg-slate-900/28 dark:bg-slate-950/78" />
      <DialogPanel
        aria-busy={convertingToTask}
        className={`support-convert-modal relative w-full max-w-2xl overflow-y-auto rounded-lg ${modalShell}`}
      >
        <div className="flex items-center justify-between border-b px-5 py-4 border-tr-border bg-tr-surface">
          <div>
            <DialogTitle className="text-base font-semibold text-tr-text-primary">
              {translate(locale, 'ui.convertTicketToTaskModal.convertTicketTask')}
            </DialogTitle>
            <p className="mt-0.5 text-xs text-tr-text-tertiary">
              SUP-{selectedTicket.id} · {selectedTicket.title}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={convertingToTask}
            className={`rounded-lg p-2 transition-colors text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white ${convertingToTask ? 'opacity-50' : ''}`}
            aria-label={translate(locale, 'common.close')}
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {createdTask ? (
          <div className="space-y-4 px-5 pb-5 pt-4" role="status">
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/30 dark:text-emerald-200">
              <p className="font-semibold">{translate(locale, 'ui.convertTicketToTaskModal.createdTitle')}</p>
              <p className="mt-1 break-words">
                {translate(locale, 'ui.convertTicketToTaskModal.createdDescription', {
                  key: taskKey(createdTask.id, createdTask.productId),
                  title: createdTask.title,
                })}
              </p>
            </div>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                {translate(locale, 'ui.convertTicketToTaskModal.close')}
              </button>
              <Link
                to={taskHref(createdTask.id, createdTask.productId)}
                onClick={onClose}
                className="tr-button-primary flex-1 rounded-lg bg-blue-600 px-4 py-2.5 text-center text-sm font-semibold text-white hover:bg-blue-700"
              >
                {translate(locale, 'ui.convertTicketToTaskModal.openTask')}
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="space-y-4 px-5 pb-5 pt-4">
            <div>
              <label htmlFor="support-convert-task-title" className={`mb-2 block text-xs font-semibold ${modalLabel}`}>
                {translate(locale, 'ui.convertTicketToTaskModal.taskTitle')}
              </label>
              <input
                type="text"
                id="support-convert-task-title"
                data-autofocus
                required
                value={convertTaskForm.title}
                onChange={e => setConvertTaskForm({ ...convertTaskForm, title: e.target.value })}
                className={`w-full rounded-lg px-3.5 py-2.5 text-sm transition focus:outline-none ${modalField}`}
                placeholder={translate(locale, 'ui.convertTicketToTaskModal.taskTitle2')}
              />
            </div>

            <div>
              <label htmlFor="support-convert-description" className={`mb-2 block text-xs font-semibold ${modalLabel}`}>
                {translate(locale, 'ui.convertTicketToTaskModal.description')}
              </label>
              <textarea
                id="support-convert-description"
                value={convertTaskForm.description}
                onChange={e => setConvertTaskForm({ ...convertTaskForm, description: e.target.value })}
                className={`min-h-[132px] w-full resize-y rounded-lg px-3.5 py-2.5 text-sm transition focus:outline-none ${modalField}`}
                placeholder={translate(locale, 'ui.convertTicketToTaskModal.taskDescription')}
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label htmlFor="support-convert-priority" className={`mb-2 block text-xs font-semibold ${modalLabel}`}>
                  {translate(locale, 'ui.convertTicketToTaskModal.priority')}
                </label>
                <select
                  id="support-convert-priority"
                  value={convertTaskForm.priority}
                  onChange={e => setConvertTaskForm({ ...convertTaskForm, priority: e.target.value })}
                  style={nativeSelectThemeStyle}
                  className={`w-full appearance-none rounded-lg px-3.5 py-2.5 text-sm transition focus:outline-none ${modalField}`}
                >
                  {['low', 'medium', 'high', 'critical'].map(priority => (
                    <option key={priority} style={nativeOptionStyle} value={priority}>
                      {translate(locale, `supportTickets.priorityLabels.${priority}`)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="support-convert-due" className={`mb-2 block text-xs font-semibold ${modalLabel}`}>
                  {translate(locale, 'ui.convertTicketToTaskModal.dueDate')}
                </label>
                <DateInput
                  id="support-convert-due"
                  value={convertTaskForm.dueDate}
                  onChange={dueDate => setConvertTaskForm({ ...convertTaskForm, dueDate })}
                  isClearable
                  className={`w-full min-w-0 rounded-lg px-3.5 py-2.5 text-sm transition ${modalField}`}
                />
              </div>

              <div>
                <label htmlFor="support-convert-estimate" className={`mb-2 block text-xs font-semibold ${modalLabel}`}>
                  {translate(locale, 'ui.taskEditorModal.storyPoints')}
                </label>
                <select
                  id="support-convert-estimate"
                  value={convertTaskForm.storyPoints}
                  onChange={e => setConvertTaskForm({ ...convertTaskForm, storyPoints: e.target.value })}
                  style={nativeSelectThemeStyle}
                  className={`w-full appearance-none rounded-lg px-3.5 py-2.5 text-sm transition focus:outline-none ${modalField}`}
                >
                  <option style={nativeOptionStyle} value="">
                    -
                  </option>
                  {STORY_POINT_SCALE.map(point => (
                    <option style={nativeOptionStyle} key={point} value={String(point)}>
                      {point}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3" aria-busy={targets.loading}>
              <div>
                <label htmlFor="support-convert-assignee" className={`mb-2 block text-xs font-semibold ${modalLabel}`}>
                  {translate(locale, 'ui.convertTicketToTaskModal.assignee')}
                </label>
                <select
                  id="support-convert-assignee"
                  value={convertTaskForm.assigneeUserId}
                  onChange={e => setConvertTaskForm({ ...convertTaskForm, assigneeUserId: e.target.value })}
                  style={nativeSelectThemeStyle}
                  className={fieldClass}
                >
                  <option style={nativeOptionStyle} value="">
                    {selectedTicket.assignedTo?.name
                      ? `${translate(locale, 'ui.convertTicketToTaskModal.ticketAssignee')} (${selectedTicket.assignedTo.name})`
                      : translate(locale, 'ui.convertTicketToTaskModal.ticketAssignee')}
                  </option>
                  {targets.people.map(person => (
                    <option key={person.userId} style={nativeOptionStyle} value={String(person.userId)}>
                      {person.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="support-convert-column" className={`mb-2 block text-xs font-semibold ${modalLabel}`}>
                  {translate(locale, 'ui.convertTicketToTaskModal.column')}
                </label>
                <select
                  id="support-convert-column"
                  value={convertTaskForm.productColumnId}
                  onChange={e => setConvertTaskForm({ ...convertTaskForm, productColumnId: e.target.value })}
                  style={nativeSelectThemeStyle}
                  className={fieldClass}
                >
                  <option style={nativeOptionStyle} value="">
                    {translate(locale, 'ui.convertTicketToTaskModal.defaultColumn')}
                  </option>
                  {targets.columns.map(column => (
                    <option key={column.id} style={nativeOptionStyle} value={String(column.id)}>
                      {localizeDefaultColumnLabel(column.columnLabel, locale)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="support-convert-sprint" className={`mb-2 block text-xs font-semibold ${modalLabel}`}>
                  {translate(locale, 'ui.convertTicketToTaskModal.sprint')}
                </label>
                <select
                  id="support-convert-sprint"
                  value={convertTaskForm.sprintId}
                  onChange={e => setConvertTaskForm({ ...convertTaskForm, sprintId: e.target.value })}
                  style={nativeSelectThemeStyle}
                  className={fieldClass}
                >
                  <option style={nativeOptionStyle} value="">
                    {translate(locale, 'ui.convertTicketToTaskModal.noSprint')}
                  </option>
                  {targets.sprints.map(sprint => (
                    <option key={sprint.id} style={nativeOptionStyle} value={String(sprint.id)}>
                      {sprint.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="rounded-lg border px-4 py-3 text-xs leading-5 border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-950/45 dark:text-slate-400">
              {targets.loading
                ? translate(locale, 'ui.convertTicketToTaskModal.loadingOptions')
                : translate(locale, 'ui.convertTicketToTaskModal.targetNote')}
            </div>

            <div className="flex gap-3 pt-1">
              <button
                type="button"
                onClick={onClose}
                disabled={convertingToTask}
                className={`flex-1 rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-800 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200 ${convertingToTask ? 'opacity-50' : ''}`}
              >
                {translate(locale, 'ui.convertTicketToTaskModal.cancel')}
              </button>
              <button
                type="submit"
                disabled={convertingToTask || !convertTaskForm.title.trim()}
                className={`flex-1 rounded-lg px-4 py-2.5 text-sm font-semibold text-white transition-colors ${convertingToTask || !convertTaskForm.title.trim() ? 'cursor-not-allowed bg-slate-400' : 'bg-blue-600 hover:bg-blue-500'}`}
              >
                {convertingToTask
                  ? translate(locale, 'ui.convertTicketToTaskModal.creating')
                  : translate(locale, 'ui.convertTicketToTaskModal.createTask')}
              </button>
            </div>
          </form>
        )}
      </DialogPanel>
    </Dialog>
  );
}
