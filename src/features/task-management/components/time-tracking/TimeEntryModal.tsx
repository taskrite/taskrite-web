import React from 'react';
import { useDialogFocus } from '@/hooks/useDialogFocus';
import { translate } from '@/i18n';
import { DateInput } from '@/components/ui/DatePicker';
import type { TimeEntry } from '../../types';

export type TimeEntryForm = {
  task: string;
  category: TimeEntry['category'];
  date: string;
  notes: string;
  startTime: string;
  endTime: string;
};

type TimeEntryModalProps = {
  form: TimeEntryForm;
  loading: boolean;
  theme: string;
  locale: string;
  t: (key: string) => string;
  formatTime: (hours: number) => string;
  calculateHours: (startTime: string, endTime: string) => number;
  onChange: (next: TimeEntryForm) => void;
  onClose: () => void;
  onSave: () => void;
};

// Labels come from clockwork.categories so the modal matches the time tracking page in both languages.
const categoryOptions: Array<TimeEntry['category']> = ['development', 'design', 'testing', 'documentation', 'meeting'];

const ClockIcon = () => (
  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-6 w-6">
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </svg>
);
const CloseIcon = () => (
  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
    <path strokeLinecap="round" d="M6 6l12 12M18 6L6 18" />
  </svg>
);

export default function TimeEntryModal({
  form,
  loading,
  locale,
  t,
  formatTime,
  calculateHours,
  onChange,
  onClose,
  onSave,
}: TimeEntryModalProps) {
  const canSave = !loading && Boolean(form.task.trim());

  const dialogRef = React.useRef<HTMLDivElement>(null);
  const dialogTitleId = React.useId();
  useDialogFocus(true, dialogRef, onClose);
  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      role="presentation"
      onClick={event => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={dialogTitleId}
        tabIndex={-1}
        className={`w-full max-w-2xl overflow-hidden rounded-xl shadow-xl border border-slate-200/90 bg-white dark:border-slate-700/80 dark:bg-slate-900`}
      >
        <div
          className={`flex items-center justify-between border-b px-6 py-5 border-slate-200/90 bg-white dark:border-slate-700/80 dark:bg-slate-900`}
        >
          <div className="flex items-center gap-4">
            <div
              className={`flex h-12 w-12 items-center justify-center rounded-lg text-xl font-bold bg-blue-50 text-blue-600 dark:bg-slate-700/80 dark:text-slate-100`}
            >
              <ClockIcon />
            </div>
            <div>
              <h3 id={dialogTitleId} className={`text-xl font-bold text-tr-text-primary`}>
                {t('taskManagement.timeEntryTitle')}
              </h3>
              <p className={`mt-1 text-xs text-slate-500`}>
                {translate(locale, 'ui.timeEntryModal.addNewTrackedWork')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className={`flex h-11 w-11 items-center justify-center rounded-lg text-xl transition-all text-slate-500 hover:bg-slate-100 hover:text-slate-700 dark:text-slate-400 dark:hover:bg-slate-700/70 dark:hover:text-white`}
            aria-label={translate(locale, 'ui.timeEntryModal.close')}
          >
            <CloseIcon />
          </button>
        </div>

        <div className="max-h-[70vh] overflow-y-auto px-6 py-6">
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <label className="block">
                <span className={`mb-2 block text-sm font-bold text-tr-text-secondary`}>
                  {t('taskManagement.taskDescLabel')}
                </span>
                <input
                  type="text"
                  value={form.task}
                  onChange={event => onChange({ ...form, task: event.target.value })}
                  placeholder={translate(locale, 'ui.timeEntryModal.whatDidWork')}
                  className={`w-full rounded-lg border px-4 py-3.5 text-sm transition-all focus:outline-none focus:ring-2 focus:ring-blue-500 border-slate-200 bg-slate-50/70 text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-800/90 dark:text-white dark:placeholder:text-slate-500`}
                />
              </label>

              <label className="block">
                <span className={`mb-2 block text-sm font-bold text-tr-text-secondary`}>
                  {t('taskManagement.categoryLabel')}
                </span>
                <select
                  value={form.category}
                  onChange={event => onChange({ ...form, category: event.target.value as TimeEntry['category'] })}
                  className={`w-full rounded-lg border px-4 py-3.5 text-sm transition-all focus:outline-none focus:ring-2 focus:ring-blue-500 border-slate-200 bg-slate-50/70 text-slate-900 dark:border-slate-700 dark:bg-slate-800/90 dark:text-white`}
                >
                  {categoryOptions.map(category => (
                    <option key={category} value={category}>
                      {translate(locale, `clockwork.categories.${category}`)}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <TimeInput
                label={t('taskManagement.dateLabel')}
                type="date"
                value={form.date}
                onChange={value => onChange({ ...form, date: value })}
              />
              <TimeInput
                label={t('taskManagement.startTimeLabel')}
                type="time"
                value={form.startTime}
                onChange={value => onChange({ ...form, startTime: value })}
              />
              <TimeInput
                label={t('taskManagement.endTimeLabel')}
                type="time"
                value={form.endTime}
                onChange={value => onChange({ ...form, endTime: value })}
              />
            </div>

            <div
              className={`rounded-xl border p-5 border-blue-200/90 bg-blue-50 dark:border-blue-700/80 dark:bg-blue-950/20`}
            >
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p
                    className={`mb-2 text-[11px] font-bold uppercase tracking-[0.16em] text-blue-700/80 dark:text-blue-300/80`}
                  >
                    {t('taskManagement.totalDuration')}
                  </p>
                  <p className={`text-3xl font-semibold tracking-tight text-blue-700 dark:text-blue-200`}>
                    {formatTime(calculateHours(form.startTime, form.endTime))}
                  </p>
                </div>
                <div
                  className={`max-w-[220px] rounded-lg px-4 py-3 text-xs font-medium border border-blue-100 bg-white/70 text-slate-600 dark:border-blue-800/40 dark:bg-slate-900/40 dark:text-slate-300`}
                >
                  {translate(locale, 'ui.timeEntryModal.durationCalculatedAutomaticallySelected')}
                </div>
              </div>
            </div>

            <label className="block">
              <span className={`mb-2 block text-sm font-bold text-tr-text-secondary`}>
                {t('taskManagement.notesLabel')}
              </span>
              <textarea
                value={form.notes}
                onChange={event => onChange({ ...form, notes: event.target.value })}
                placeholder={t('taskManagement.notesPlaceholder')}
                rows={4}
                className={`w-full resize-none rounded-lg border px-4 py-3.5 text-sm transition-all focus:outline-none focus:ring-2 focus:ring-blue-500 border-slate-200 bg-slate-50/70 text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-800/90 dark:text-white dark:placeholder:text-slate-500`}
              />
            </label>
          </div>
        </div>

        <div
          className={`flex items-center justify-between gap-3 border-t px-6 py-4 border-slate-200/90 bg-slate-50/80 dark:border-slate-700/80 dark:bg-slate-800/50`}
        >
          <p className={`text-xs text-slate-500`}>
            {translate(locale, 'ui.timeEntryModal.taskDescriptionRequiredSave')}
          </p>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className={`rounded-lg px-5 py-2.5 text-sm font-semibold transition-all ${'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:bg-slate-700/80 dark:text-white dark:hover:bg-slate-600 dark:border-0'}`}
            >
              {t('taskManagement.cancel')}
            </button>
            <button
              type="button"
              onClick={onSave}
              disabled={!canSave}
              className={`rounded-lg px-6 py-2.5 text-sm font-bold text-white transition-all ${canSave ? 'bg-blue-600 hover:bg-blue-700 dark:bg-blue-600 dark:hover:bg-blue-500' : 'cursor-not-allowed bg-slate-500 opacity-50'}`}
            >
              {loading ? t('taskManagement.savingEntry') : t('taskManagement.saveEntry')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

type TimeInputProps = {
  label: string;
  type: 'date' | 'time';
  value: string;
  onChange: (value: string) => void;
};

const TIME_INPUT_CLASS =
  'w-full rounded-lg border px-4 py-3.5 text-sm transition-all focus:outline-none focus:ring-2 focus:ring-blue-500 border-slate-200 bg-slate-50/70 text-slate-900 dark:border-slate-700 dark:bg-slate-800/90 dark:text-white';

function TimeInput({ label, type, value, onChange }: TimeInputProps) {
  return (
    <label className="block">
      <span className={`mb-2 block text-sm font-bold text-tr-text-secondary`}>{label}</span>
      {type === 'date' ? (
        <DateInput aria-label={label} value={value} onChange={onChange} className={TIME_INPUT_CLASS} />
      ) : (
        <input
          type={type}
          value={value}
          onChange={event => onChange(event.target.value)}
          className={TIME_INPUT_CLASS}
        />
      )}
    </label>
  );
}
