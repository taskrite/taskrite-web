import React from 'react';
import { Link } from 'react-router-dom';
import AssignmentOutlinedIcon from '@/components/icons/material/AssignmentOutlined';
import { PriorityBars } from '@/components/ui/PriorityBars';
import { localizeDefaultColumnLabel } from '@/features/task-management/utils/board/columnLabels';
import { taskKey } from '@/features/task-management/utils/taskKey';
import { getT } from '@/i18n';
import { calendarDay, localDayKey } from '@/lib/format/businessTime';
import type { DashboardData } from '../types';
import { formatShortDate } from '../utils/dashboardDate';
import { dashboardTaskHref } from '../utils/taskFocus';
import { DashboardCard, DashboardEmpty } from './DashboardCard';
import { TaskDistribution } from './TaskDistribution';
import type { WidgetProps } from './widgetProps';

type Locale = 'tr' | 'en';
type AssignedTask = NonNullable<DashboardData['myTasks']>[number];

const MAX_TASKS = 8;
const KNOWN_PRIORITIES = ['critical', 'high', 'medium', 'low'];

function translator(locale: Locale) {
  return (key: string, params?: Record<string, string | number>) => getT(locale)(`dashboardEnterprise.${key}`, params);
}

type PersonalTaskWidgetProps = WidgetProps & {
  height: number;
  productName?: string;
  onOpenTask: (id: string) => void;
  onOpenTasks: () => void;
};

/** The user's open tasks, as a list with due dates or as a distribution over the board columns. */
export function PersonalTaskWidget({
  data,
  locale,
  theme,
  copy,
  height,
  productName,
  onOpenTask,
  onOpenTasks,
}: PersonalTaskWidgetProps) {
  const [showsDistribution, setShowsDistribution] = React.useState(false);
  const t = translator(locale);
  const work = data?.personalWork;
  const signals = [
    { key: 'overdue', value: work?.overdue },
    { key: 'today', value: work?.dueToday },
    { key: 'upcoming', value: work?.upcoming },
    { key: 'high', value: work?.highPriority },
  ] as const;
  const numberFormat = new Intl.NumberFormat(locale);
  return (
    <div className="de-personal-work">
      <div role="group" aria-label={t('myFocus')} className="de-personal-tabs">
        <button type="button" aria-pressed={!showsDistribution} onClick={() => setShowsDistribution(false)}>
          {t('taskList')}
        </button>
        <button type="button" aria-pressed={showsDistribution} onClick={() => setShowsDistribution(true)}>
          {t('distribution')}
        </button>
      </div>
      <div className="min-h-0 flex-1">
        {showsDistribution ? (
          <TaskDistribution
            theme={theme}
            locale={locale}
            copy={{ ...copy, myWork: t('distribution') }}
            data={data}
            height={Math.max(100, height - 32)}
            onOpenTasks={onOpenTasks}
            onOpenTask={onOpenTask}
          />
        ) : (
          <DashboardCard
            title={t('myFocus')}
            subtitle={t('assignedSnapshot')}
            icon={<AssignmentOutlinedIcon />}
            action={
              <Link className="de-text-action" to={dashboardTaskHref('open')}>
                {t('viewTasks')} <span aria-hidden="true">↗</span>
              </Link>
            }
          >
            <ul className="de-task-signals">
              {signals.map(({ key, value }) => (
                <li key={key}>
                  <Link
                    to={dashboardTaskHref(key)}
                    data-focus={key}
                    data-active={!!value}
                    title={key === 'upcoming' ? t('upcomingHint') : undefined}
                  >
                    {t(key)} <strong>{value == null ? '—' : numberFormat.format(value)}</strong>
                  </Link>
                </li>
              ))}
            </ul>
            {data?.myTasks?.length ? (
              <ol className="de-assigned-tasks">
                {data.myTasks.slice(0, MAX_TASKS).map(task => (
                  <TaskRow
                    key={task.id}
                    task={task}
                    locale={locale}
                    productName={productName}
                    onOpen={() => onOpenTask(task.id)}
                  />
                ))}
              </ol>
            ) : (
              <DashboardEmpty title={t('noTasks')} description={t('noTasksHint')} icon={<AssignmentOutlinedIcon />} />
            )}
          </DashboardCard>
        )}
      </div>
    </div>
  );
}

/** Only dates that need attention are marked; compares whole days on the calendar of the device. */
function dueState(dueDate: string | null | undefined) {
  if (!dueDate) return undefined;
  const due = calendarDay(dueDate);
  const today = localDayKey(new Date());
  if (due && due < today) return { tone: 'danger', textKey: 'overdue' };
  return due === today ? { tone: 'warning', textKey: 'today' } : undefined;
}

type TaskRowProps = { task: AssignedTask; locale: Locale; productName?: string; onOpen: () => void };

function TaskRow({ task, locale, productName, onOpen }: TaskRowProps) {
  const t = translator(locale);
  const due = dueState(task.dueDate);
  const priority = (task.priority ?? '').toLowerCase();
  const column = localizeDefaultColumnLabel(task.column || task.status, locale);
  return (
    <li>
      <button type="button" onClick={onOpen}>
        <span className="de-focus-key">{taskKey(String(task.id).replace(/^\D+-/, ''))}</span>
        <span className="de-focus-main">
          <strong>{task.title}</strong>
          <small>{[column, productName].filter(Boolean).join(' · ')}</small>
        </span>
        <span className="de-focus-due" data-tone={due?.tone}>
          {task.dueDate ? (
            formatShortDate(task.dueDate, locale)
          ) : (
            <span className="de-focus-muted">{t('noDueDate')}</span>
          )}
          {due && <span className="sr-only">{` · ${t(due.textKey)}`}</span>}
        </span>
        <span className="tr-priority de-priority-mark" data-priority={priority}>
          <PriorityBars priority={priority} size={12} />
          {KNOWN_PRIORITIES.includes(priority) ? t(`priority.${priority}`) : task.priority}
        </span>
      </button>
    </li>
  );
}
