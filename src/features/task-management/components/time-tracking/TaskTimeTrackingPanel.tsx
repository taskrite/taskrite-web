import { translate, translateFor } from '@/i18n';
import React from 'react';
import type { TimeEntry } from '../../types';
import './TaskTimeTrackingPanel.css';
import CodeRounded from '@/components/icons/material/CodeRounded';
import PaletteOutlined from '@/components/icons/material/PaletteOutlined';
import ScienceOutlined from '@/components/icons/material/ScienceOutlined';
import DescriptionOutlined from '@/components/icons/material/DescriptionOutlined';
import GroupsOutlined from '@/components/icons/material/GroupsOutlined';
import PushPinOutlined from '@/components/icons/material/PushPinOutlined';
import CalendarTodayOutlined from '@/components/icons/material/CalendarTodayOutlined';
import ScheduleOutlined from '@/components/icons/material/ScheduleOutlined';
import PersonOutline from '@/components/icons/material/PersonOutline';
import ChatBubbleOutline from '@/components/icons/material/ChatBubbleOutline';

type TaskTimeTrackingPanelProps = {
  timeEntries: TimeEntry[];
  loadingTimeEntries: boolean;
  totalTrackedHours: number;
  latestTimeEntry: TimeEntry | null;
  averageSessionHours: number;
  topTimeCategory?: [TimeEntry['category'], number];
  locale: string;
  theme: string | boolean;
  t: (key: string) => string;
  formatTime: (hours: number) => string;
  formatDateSafe: (dateString: string) => string;
  onCreateTimeEntry: () => void;
  onDeleteTimeEntry: (entryId: number) => void;
};

const isDarkTheme = (theme: string | boolean) => theme === 'dark' || theme === true;

const iconProps = { fontSize: 'inherit', 'aria-hidden': true } as const;

/** Category names are stored as codes ("development"); show the localized Clockwork label. */
const timeCategoryLabel = (t: (key: string) => string, category: string) => {
  const key = `clockwork.categories.${category}`;
  const label = t(key);
  return label && label !== key ? label : category;
};

const getCategoryIcon = (category: TimeEntry['category']) => {
  switch (category) {
    case 'development':
      return <CodeRounded {...iconProps} />;
    case 'design':
      return <PaletteOutlined {...iconProps} />;
    case 'testing':
      return <ScienceOutlined {...iconProps} />;
    case 'documentation':
      return <DescriptionOutlined {...iconProps} />;
    case 'meeting':
      return <GroupsOutlined {...iconProps} />;
    default:
      return <PushPinOutlined {...iconProps} />;
  }
};

const getCategoryColor = (category: TimeEntry['category']) => {
  switch (category) {
    case 'development':
      return 'bg-slate-100 text-slate-800 dark:bg-slate-900/50 dark:text-slate-200';
    case 'design':
      return 'bg-purple-100 text-purple-800 dark:bg-purple-900/50 dark:text-purple-200';
    case 'testing':
      return 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200';
    case 'documentation':
      return 'bg-green-100 text-green-800 dark:bg-green-900/50 dark:text-green-200';
    case 'meeting':
      return 'bg-pink-100 text-pink-800 dark:bg-pink-900/50 dark:text-pink-200';
    default:
      return '';
  }
};

const TaskTimeTrackingPanel: React.FC<TaskTimeTrackingPanelProps> = ({
  timeEntries,
  loadingTimeEntries,
  totalTrackedHours,
  latestTimeEntry,
  averageSessionHours,
  topTimeCategory,
  locale,
  theme,
  t,
  formatTime,
  formatDateSafe,
  onCreateTimeEntry,
  onDeleteTimeEntry,
}) => {
  const isDark = isDarkTheme(theme);

  return (
    <div className="task-time-panel flex min-h-0 flex-col p-4 sm:p-5">
      <div className="task-time-toolbar">
        <p className={`task-time-intro text-tr-text-tertiary`}>
          {translateFor(locale.startsWith('tr'), 'ui.taskTimeTrackingPanel.timeEntriesTaskLast')}
        </p>
        <button
          type="button"
          onClick={onCreateTimeEntry}
          className={`task-time-create rounded-md font-semibold transition-colors bg-blue-600 text-white hover:bg-blue-700 dark:bg-blue-600 dark:text-white dark:hover:bg-blue-500`}
        >
          <span aria-hidden="true" className="task-time-plus">
            +
          </span>
          <span>{t('taskManagement.newTimeEntry')}</span>
        </button>
      </div>
      <div className="task-time-summary">
        <TimeMetricCard
          label={t('taskManagement.totalTime')}
          value={formatTime(totalTrackedHours)}
          caption={translate(locale, 'ui.taskTimeTrackingPanel.trackedTimeTask')}
        />
        <TimeMetricCard
          label={t('taskManagement.recordCount')}
          value={String(timeEntries.length)}
          caption={translate(locale, 'ui.taskTimeTrackingPanel.totalTrackedSessions')}
        />
        <LastSessionCard
          t={t}
          latestTimeEntry={latestTimeEntry}
          topTimeCategory={topTimeCategory}
          locale={locale}
          formatDateSafe={formatDateSafe}
        />
      </div>

      <div className="pr-1">
        {loadingTimeEntries && timeEntries.length === 0 ? (
          <div className={`py-8 text-center text-tr-text-tertiary`}>
            <p className="text-sm font-bold">{t('taskManagement.loadingText')}</p>
          </div>
        ) : timeEntries.length === 0 ? (
          <div
            className={`rounded-md border px-4 py-5 text-sm border-slate-200 bg-white text-slate-500 dark:border-slate-800 dark:bg-slate-900/25 dark:text-slate-500`}
          >
            <p className={`font-semibold text-tr-text-secondary`}>{t('taskManagement.noTimeEntriesYet')}</p>
            <p className={`mt-2 text-xs text-slate-500`}>{t('taskManagement.noTimeEntriesHint')}</p>
          </div>
        ) : (
          <div
            className={`overflow-hidden rounded-md border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/20`}
          >
            {timeEntries.map((entry, index) => (
              <TimeEntryCard
                key={entry.id || index}
                entry={entry}
                index={index}
                totalEntries={timeEntries.length}
                averageSessionHours={averageSessionHours}
                locale={locale}
                isDark={isDark}
                t={t}
                formatTime={formatTime}
                formatDateSafe={formatDateSafe}
                onDelete={() => onDeleteTimeEntry(entry.id)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

type TimeMetricCardProps = {
  label: string;
  value: string;
  caption: string;
};

const TimeMetricCard: React.FC<TimeMetricCardProps> = ({ label, value, caption }) => (
  <div
    className={`task-time-metric rounded-md border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/35`}
  >
    <p className={`task-time-label text-tr-text-tertiary`}>{label}</p>
    <div className="task-time-metric-body">
      <p className={`task-time-value text-tr-text-primary`}>{value}</p>
      <span className={`task-time-caption text-tr-text-tertiary`}>{caption}</span>
    </div>
  </div>
);

type LastSessionCardProps = {
  latestTimeEntry: TimeEntry | null;
  topTimeCategory?: [TimeEntry['category'], number];
  locale: string;
  t: (key: string) => string;
  formatDateSafe: (dateString: string) => string;
};

const LastSessionCard: React.FC<LastSessionCardProps> = ({
  latestTimeEntry,
  topTimeCategory,
  locale,
  t,
  formatDateSafe,
}) => (
  <div
    className={`task-time-metric task-time-last-session rounded-md border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/35`}
  >
    <p className={`task-time-label text-tr-text-tertiary`}>
      {translate(locale, 'ui.taskTimeTrackingPanel.lastSession')}
    </p>
    <div className="task-time-session-body">
      <div className="min-w-0">
        <p className={`task-time-session-date text-tr-text-primary`}>
          {latestTimeEntry ? formatDateSafe(latestTimeEntry.date) : '-'}
        </p>
        <p className={`task-time-caption text-tr-text-tertiary`}>
          {latestTimeEntry
            ? `${latestTimeEntry.startTime} - ${latestTimeEntry.endTime}`
            : translate(locale, 'ui.taskTimeTrackingPanel.noSessionsYet')}
        </p>
      </div>
      {topTimeCategory && (
        <span
          className={`task-time-category inline-flex items-center rounded-md border px-2 py-1 text-[11px] font-medium border-tr-border bg-tr-surface-hover text-tr-text-secondary`}
        >
          {getCategoryIcon(topTimeCategory[0])}
          <span className="ml-1">{timeCategoryLabel(t, topTimeCategory[0])}</span>
        </span>
      )}
    </div>
  </div>
);

type TimeEntryCardProps = {
  entry: TimeEntry;
  index: number;
  totalEntries: number;
  averageSessionHours: number;
  locale: string;
  isDark: boolean;
  t: (key: string) => string;
  formatTime: (hours: number) => string;
  formatDateSafe: (dateString: string) => string;
  onDelete: () => void;
};

const TimeEntryCard: React.FC<TimeEntryCardProps> = ({ entry, locale, t, formatTime, formatDateSafe, onDelete }) => (
  <div
    className={`border-b p-3 transition last:border-b-0 border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/55`}
  >
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className={`rounded-md px-2 py-1 text-xs font-semibold ${getCategoryColor(entry.category)}`}>
            {timeCategoryLabel(t, entry.category)}
          </span>
          <div
            className={`rounded-md px-2 py-1 text-xs font-bold border bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-100 dark:border-slate-700`}
          >
            {formatTime(entry.hours)}
          </div>
        </div>
        <p className={`mt-2 text-sm font-semibold text-tr-text-primary`}>{entry.task}</p>
      </div>
      <button
        onClick={onDelete}
        className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition border bg-red-50 text-red-700 border-red-200/80 hover:bg-red-100 dark:border-red-900/25 dark:bg-red-950/15 dark:text-red-300 dark:hover:bg-red-950/35`}
      >
        {t('taskManagement.delete')}
      </button>
    </div>

    <div className="flex flex-wrap items-center gap-4 text-xs">
      <span className={`inline-flex items-center gap-1 text-tr-text-secondary`}>
        <CalendarTodayOutlined {...iconProps} /> {formatDateSafe(entry.date)}
      </span>
      <span className={`inline-flex items-center gap-1 text-tr-text-secondary`}>
        <ScheduleOutlined {...iconProps} /> {entry.startTime} - {entry.endTime}
      </span>
      <span className={`inline-flex items-center gap-1 text-tr-text-secondary`}>
        <PersonOutline {...iconProps} /> {entry.developer}
      </span>
    </div>

    {entry.notes && (
      <div
        className={`mt-3 rounded-md border px-3 py-2 border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-900/45 dark:text-slate-300`}
      >
        <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.16em] opacity-70">
          {translate(locale, 'ui.taskTimeTrackingPanel.sessionNote')}
        </p>
        <p className="text-xs leading-5">
          <ChatBubbleOutline {...iconProps} /> {entry.notes}
        </p>
      </div>
    )}
  </div>
);

export default TaskTimeTrackingPanel;
