import React from 'react';
import { taskKey } from '@/features/task-management/utils/taskKey';
import { translate } from '@/i18n';
import type { LinkedTask, PriorityInfoMap } from '../../types';

const TRANSLATED_PRIORITIES = ['critical', 'high', 'medium', 'low'];

/** Board priorities are free text; the known ones are translated whatever their casing. */
function getPriorityLabel(priority: string | undefined, priorityInfo: PriorityInfoMap, locale: string) {
  const normalized = String(priority || '')
    .trim()
    .toLowerCase();
  if (priorityInfo[normalized]?.label) return priorityInfo[normalized].label;
  if (TRANSLATED_PRIORITIES.includes(normalized))
    return translate(locale, `ui.supportTicketMetadataSidebar.${normalized}`);
  return priority || '';
}

type Props = {
  tasks: LinkedTask[];
  locale: string;
  priorityInfo: PriorityInfoMap;
  priorityChip: (priority: string, size?: 'sm' | 'xs') => string;
  t: (key: string) => string;
};

export default function TicketLinkedTasks({ tasks, locale, priorityInfo, priorityChip, t }: Props) {
  if (tasks.length === 0)
    return (
      <p className="text-sm leading-6 text-slate-500">
        {translate(locale, 'ui.supportTicketMetadataSidebar.layoutReadyBugStory')}
      </p>
    );
  return (
    <div className="space-y-2">
      {tasks.map(task => (
        <a
          key={task.id}
          href={`/crm/task-management?taskId=${task.id}`}
          className="block rounded-md border px-3 py-3 transition border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900/55 dark:hover:bg-slate-900"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-tr-text-primary">
                {taskKey(task.id)} {task.title}
              </p>
              <p className="mt-1 break-words text-xs text-tr-text-secondary">
                {t('supportTickets.sidebar.status')}: {task.status || t('supportWave3.statusUnavailable')}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {task.assignee || translate(locale, 'ui.supportTicketMetadataSidebar.unassigned')}
              </p>
            </div>
            {task.priority ? (
              <span className={priorityChip(task.priority, 'xs')}>
                {getPriorityLabel(task.priority, priorityInfo, locale)}
              </span>
            ) : null}
          </div>
        </a>
      ))}
    </div>
  );
}
