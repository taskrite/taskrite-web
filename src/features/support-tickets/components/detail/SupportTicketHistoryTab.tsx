import React from 'react';
import { DEPARTMENT_COLORS } from '../../constants';
import type { PriorityInfoMap, StatusInfoMap, TicketHistoryEntry } from '../../types';

const CHIP = 'text-[11px] px-2 py-0.5 rounded-full font-semibold';
const NEW_STATUS_TONES = new Map([
  ['resolved', 'bg-indigo-50 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300'],
  ['in-progress', 'bg-blue-50 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300'],
  ['closed', 'bg-slate-200 text-slate-500 dark:bg-slate-700 dark:text-slate-400'],
]);
const OTHER_STATUS_TONE = 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300';

function ChangeArrow() {
  return (
    <svg className="w-3 h-3 text-tr-text-tertiary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
    </svg>
  );
}

type HistoryChangeProps = {
  entry: TicketHistoryEntry;
  priorityChip: (priority: string, size?: 'sm' | 'xs') => string;
  priorityInfo: PriorityInfoMap;
  statusInfo: StatusInfoMap;
};

/** Old and new value of a change; entries that only record that something happened show nothing here. */
function HistoryChange({ entry, priorityChip, priorityInfo, statusInfo }: HistoryChangeProps) {
  const { actionType, oldValue, newValue } = entry;
  if (!newValue) return null;
  if (actionType === 'assigned')
    return (
      <span className="text-xs text-slate-600 dark:text-slate-400">
        → <span className="font-semibold">{newValue}</span>
      </span>
    );
  if (!oldValue) return null;

  switch (actionType) {
    case 'status_changed':
      return (
        <>
          <span className={`${CHIP} bg-slate-100 text-slate-500 dark:bg-slate-700/60 dark:text-slate-400`}>
            {statusInfo[oldValue]?.label || oldValue}
          </span>
          <ChangeArrow />
          <span className={`${CHIP} ${NEW_STATUS_TONES.get(newValue) ?? OTHER_STATUS_TONE}`}>
            {statusInfo[newValue]?.label || newValue}
          </span>
        </>
      );
    case 'priority_changed':
      return (
        <>
          <span className={priorityChip(oldValue)}>{priorityInfo[oldValue]?.label || oldValue}</span>
          <ChangeArrow />
          <span className={priorityChip(newValue)}>{priorityInfo[newValue]?.label || newValue}</span>
        </>
      );
    case 'assignment_changed':
      return (
        <>
          <span className={`${CHIP} bg-slate-100 text-slate-600 dark:bg-slate-700/60 dark:text-slate-300`}>
            {oldValue}
          </span>
          <ChangeArrow />
          <span className={`${CHIP} bg-indigo-50 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300`}>
            {newValue}
          </span>
        </>
      );
    default:
      return null;
  }
}

type SupportTicketHistoryTabProps = {
  formatDateTime: (dateString: string) => string;
  getHistoryIcon: (actionType: string) => { bubble: string; icon: React.ReactNode };
  getHistoryLabel: (entry: TicketHistoryEntry) => string;
  loadingHistory: boolean;
  priorityChip: (priority: string, size?: 'sm' | 'xs') => string;
  priorityInfo: PriorityInfoMap;
  statusInfo: StatusInfoMap;
  t: (key: string) => string;
  ticketHistory: TicketHistoryEntry[];
};

export default function SupportTicketHistoryTab({
  formatDateTime,
  getHistoryIcon,
  getHistoryLabel,
  loadingHistory,
  priorityChip,
  priorityInfo,
  statusInfo,
  t,
  ticketHistory,
}: SupportTicketHistoryTabProps) {
  return (
    <div className="support-ticket-timeline mx-auto max-w-4xl px-4 py-4 sm:px-6" aria-busy={loadingHistory}>
      {loadingHistory ? (
        <div className="flex items-center justify-center py-6">
          <div className="w-7 h-7 border-2 border-t-transparent rounded-full animate-spin border-slate-300 dark:border-slate-600" />
        </div>
      ) : ticketHistory.length === 0 ? (
        <div className="flex items-center gap-3 rounded-md border px-4 py-3 bg-slate-50 border-slate-200 text-slate-500 dark:bg-slate-800/30 dark:border-slate-700/40 dark:text-slate-500">
          <svg
            className="h-6 w-6 shrink-0 text-slate-300 dark:text-slate-700"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.5}
              d="M12 8v4l3 3M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
          <p className="text-sm font-semibold text-slate-600 dark:text-slate-400">
            {t('supportTickets.history.empty')}
          </p>
        </div>
      ) : (
        <div className="relative">
          <div className="absolute left-3.5 top-0 bottom-0 w-px bg-slate-200 dark:bg-slate-700" />
          <ol className="space-y-0">
            {[...ticketHistory].reverse().map(entry => {
              const iconInfo = getHistoryIcon(entry.actionType);
              return (
                <li key={entry.id} className="relative pb-2 pl-10 last:pb-0">
                  <div
                    className={`absolute left-0 top-0 w-7 h-7 rounded-full border-2 flex items-center justify-center z-10 ${iconInfo.bubble}`}
                  >
                    {iconInfo.icon}
                  </div>
                  <div className="rounded-md px-3 py-2.5 bg-slate-50 dark:bg-slate-800/40">
                    <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
                      <div className="flex-1">
                        <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                          {getHistoryLabel(entry)}
                        </p>
                        <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                          <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                            {entry.actorName}
                          </span>
                          {entry.actorDepartment && (
                            <span
                              className={`text-[11px] px-1.5 py-0.5 rounded font-semibold ${DEPARTMENT_COLORS[entry.actorDepartment] || 'bg-slate-100 text-slate-500 dark:bg-slate-700 dark:text-slate-400'}`}
                            >
                              {entry.actorDepartment}
                            </span>
                          )}
                          <HistoryChange
                            entry={entry}
                            priorityChip={priorityChip}
                            priorityInfo={priorityInfo}
                            statusInfo={statusInfo}
                          />
                          {entry.notes && <span className="text-xs italic text-tr-text-tertiary">— {entry.notes}</span>}
                        </div>
                      </div>
                      <time dateTime={entry.createdAt} className="support-timeline-date">
                        {formatDateTime(entry.createdAt)}
                      </time>
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      )}
    </div>
  );
}
