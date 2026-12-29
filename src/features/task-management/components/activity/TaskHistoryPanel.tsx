import { translate, translateFor } from '@/i18n';
import React from 'react';
import type { TaskHistoryEntry } from '../../types';
import { formatEstimate, taskTypeLabel } from '../../utils/planning/taskPlanning';

export type HistoryFilter = 'all' | 'changes' | 'notes' | 'today';

export type TaskHistoryGroup = {
  key: string;
  representative: TaskHistoryEntry;
  entries: TaskHistoryEntry[];
};

type TaskHistoryPanelProps = {
  taskHistory: TaskHistoryEntry[];
  groupedTaskHistory: TaskHistoryGroup[];
  loadingTaskHistory: boolean;
  historyEntriesTodayCount: number;
  latestHistoryEntry: TaskHistoryEntry | null;
  topHistoryFieldEntry?: [string, number];
  historyFilter: HistoryFilter;
  historySearch: string;
  expandedHistoryGroups: Record<string, boolean>;
  locale: string;
  theme: string | boolean;
  formatDateSafe: (value: string) => string;
  formatHistoryFieldLabel: (field?: string | null) => string;
  formatHistoryValue: (value?: string | null) => string;
  onHistoryFilterChange: (filter: HistoryFilter) => void;
  onHistorySearchChange: (search: string) => void;
  onToggleHistoryGroup: (groupKey: string) => void;
};

const isTurkishLocale = (locale: string) => locale.toLowerCase().startsWith('tr');

const normalizeValue = (value?: string | null) => (value ?? '').trim();

const fieldKey = (field?: string | null) =>
  (`${field ?? ''}`.split('.').pop() ?? '').replace(/[\s_]/g, '').toLowerCase();

/** Planning fields store codes, minutes and task ids; show them the way the task page does. */
const formatHistoryFieldValue = (
  field: string | null | undefined,
  value: string | null | undefined,
  locale: string,
  formatHistoryValue: (value?: string | null) => string,
) => {
  const raw = normalizeValue(value);
  if (!raw) return formatHistoryValue(value);
  switch (fieldKey(field)) {
    case 'tasktype':
      return taskTypeLabel(raw, locale);
    case 'originalestimate':
    case 'remainingestimate':
      return Number.isFinite(Number(raw)) ? formatEstimate(Number(raw), locale) : raw;
    case 'parenttask':
    case 'blockedby':
    case 'relatesto':
      return /^\d+$/.test(raw) ? `#${raw}` : raw;
    default:
      return formatHistoryValue(value);
  }
};

const ACTION_TYPE_KEYS: Record<string, string> = {
  'field updated': 'actionFieldUpdated',
  'task created': 'actionTaskCreated',
  created: 'actionTaskCreated',
};

export const formatHistoryActionType = (actionType: string | null | undefined, locale: string) => {
  const key = ACTION_TYPE_KEYS[normalizeValue(actionType).toLowerCase()];
  return key
    ? translate(locale, `ui.taskHistoryPanel.${key}`)
    : normalizeValue(actionType) || translate(locale, 'ui.taskHistoryPanel.update');
};

const getActionVerb = (entry: TaskHistoryEntry, locale: string) => {
  const action = `${entry.actionType ?? ''} ${entry.fieldChanged ?? ''}`.toLowerCase();
  const isTurkish = isTurkishLocale(locale);

  if (/subtask/.test(action) && /complete|done|tamam/.test(`${action} ${entry.newValue ?? ''}`)) {
    return translateFor(isTurkish, 'ui.taskHistoryPanel.completedSubtask');
  }
  if (/assign/.test(action)) return translateFor(isTurkish, 'ui.taskHistoryPanel.changedAssignee');
  if (/priority/.test(action)) return translateFor(isTurkish, 'ui.taskHistoryPanel.changedPriority');
  if (/sprint/.test(action)) return translateFor(isTurkish, 'ui.taskHistoryPanel.changedSprint');
  if (/due|deadline/.test(action)) return translateFor(isTurkish, 'ui.taskHistoryPanel.changedDueDate');
  if (/story/.test(action)) return translateFor(isTurkish, 'ui.taskHistoryPanel.changedStoryPoints');
  if (/column|status|workflow/.test(action)) return translateFor(isTurkish, 'ui.taskHistoryPanel.movedTask');
  if (/comment/.test(action)) return translateFor(isTurkish, 'ui.taskHistoryPanel.commented');
  if (/note/.test(action)) return translateFor(isTurkish, 'ui.taskHistoryPanel.updatedWorkNote');
  if (/create|add|oluştur|ekle/.test(action)) return translateFor(isTurkish, 'ui.taskHistoryPanel.updatedTask');
  return translateFor(isTurkish, 'ui.taskHistoryPanel.updatedTask');
};

export const describeHistoryEntry = (
  entry: TaskHistoryEntry,
  locale: string,
  formatHistoryFieldLabel: (field?: string | null) => string,
  formatHistoryValue: (value?: string | null) => string,
) => {
  const actor = normalizeValue(entry.actorName) || translate(locale, 'ui.taskHistoryPanel.systemActor');
  const fieldLabel = formatHistoryFieldLabel(entry.fieldChanged);
  const oldValue = normalizeValue(entry.oldValue)
    ? formatHistoryFieldValue(entry.fieldChanged, entry.oldValue, locale, formatHistoryValue)
    : '';
  const newValue = normalizeValue(entry.newValue)
    ? formatHistoryFieldValue(entry.fieldChanged, entry.newValue, locale, formatHistoryValue)
    : '';
  const verb = getActionVerb(entry, locale);
  const rawField = `${entry.fieldChanged ?? ''}`.toLowerCase();
  const params = { actor, field: fieldLabel, from: oldValue, to: newValue };

  if (fieldKey(entry.fieldChanged) === 'blockedby') {
    if (newValue) return translate(locale, 'ui.taskHistoryPanel.addedBlocker', params);
    if (oldValue) return translate(locale, 'ui.taskHistoryPanel.removedBlocker', params);
  }
  if (fieldKey(entry.fieldChanged) === 'relatesto') {
    if (newValue) return translate(locale, 'ui.taskHistoryPanel.addedRelation', params);
    if (oldValue) return translate(locale, 'ui.taskHistoryPanel.removedRelation', params);
  }
  // Acceptance criteria changes carry no values (the text can be long); name the field instead of "updated the task".
  if (entry.fieldChanged && !oldValue && !newValue)
    return translate(locale, 'ui.taskHistoryPanel.updatedField', params);

  if (/column|status|workflow/.test(rawField) && oldValue && newValue) {
    return translate(locale, 'ui.taskHistoryPanel.movedColumn', params);
  }
  // Separate sentences for set / changed / cleared so an empty side never reads as "- değerinden".
  if (oldValue && newValue) return translate(locale, 'ui.taskHistoryPanel.changedField', params);
  if (newValue) return translate(locale, 'ui.taskHistoryPanel.setField', params);
  if (oldValue) return translate(locale, 'ui.taskHistoryPanel.clearedField', params);

  return `${actor} ${verb}.`;
};

const TaskHistoryPanel: React.FC<TaskHistoryPanelProps> = ({
  taskHistory,
  groupedTaskHistory,
  loadingTaskHistory,
  historyEntriesTodayCount,
  historyFilter,
  historySearch,
  expandedHistoryGroups,
  locale,
  formatDateSafe,
  formatHistoryFieldLabel,
  formatHistoryValue,
  onHistoryFilterChange,
  onHistorySearchChange,
  onToggleHistoryGroup,
}) => {
  const isTurkish = isTurkishLocale(locale);

  return (
    <div className="min-w-0 px-0 py-1">
      {taskHistory.length > 0 ? (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'all' as const, label: translateFor(isTurkish, 'ui.taskHistoryPanel.allHistory') },
              { id: 'changes' as const, label: translateFor(isTurkish, 'ui.taskHistoryPanel.changes') },
              { id: 'notes' as const, label: translateFor(isTurkish, 'ui.taskHistoryPanel.notes') },
              {
                id: 'today' as const,
                label: translateFor(isTurkish, 'ui.taskHistoryPanel.today'),
                count: historyEntriesTodayCount,
              },
            ].map(option => {
              const isActive = historyFilter === option.id;

              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => onHistoryFilterChange(option.id)}
                  className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition ${
                    isActive
                      ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-950'
                      : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-900'
                  }`}
                >
                  {option.label}
                  {option.count != null ? ` ${option.count}` : ''}
                </button>
              );
            })}
          </div>
          <input
            type="search"
            aria-label={translateFor(isTurkish, 'ui.taskHistoryPanel.searchHistory')}
            value={historySearch}
            onChange={event => onHistorySearchChange(event.target.value)}
            placeholder={translateFor(isTurkish, 'ui.taskHistoryPanel.searchActorField')}
            className={`h-8 w-full rounded-md border px-3 text-xs outline-none sm:w-56 border-tr-border bg-tr-surface text-tr-text-secondary placeholder:text-tr-text-tertiary`}
          />
        </div>
      ) : null}

      {loadingTaskHistory ? (
        <div className={`py-8 text-center text-tr-text-tertiary`}>
          <div className="mx-auto mb-3 h-6 w-6 animate-spin rounded-full border-2 border-indigo-500 border-t-transparent" />
          <p className="text-sm font-semibold">{translate(locale, 'ui.taskHistoryPanel.loadingHistory')}</p>
        </div>
      ) : taskHistory.length === 0 ? (
        <HistoryEmptyState
          title={translate(locale, 'ui.taskHistoryPanel.noHistoryRecordsYet')}
          description={translate(locale, 'ui.taskHistoryPanel.updatesTaskWillAppear')}
        />
      ) : groupedTaskHistory.length === 0 ? (
        <HistoryEmptyState
          title={translate(locale, 'ui.taskHistoryPanel.noRecordsFilter')}
          description={translate(locale, 'ui.taskHistoryPanel.switchFiltersInspectFull')}
        />
      ) : (
        <div className={`divide-y divide-slate-200/80 dark:divide-slate-800/80`}>
          {groupedTaskHistory.map((group, index) => (
            <HistoryTimelineItem
              key={group.key}
              group={group}
              index={index}
              totalGroups={groupedTaskHistory.length}
              isExpanded={Boolean(expandedHistoryGroups[group.key])}
              locale={locale}
              formatDateSafe={formatDateSafe}
              formatHistoryFieldLabel={formatHistoryFieldLabel}
              formatHistoryValue={formatHistoryValue}
              onToggle={() => onToggleHistoryGroup(group.key)}
            />
          ))}
        </div>
      )}
    </div>
  );
};

type HistoryEmptyStateProps = {
  title: string;
  description: string;
};

const HistoryEmptyState: React.FC<HistoryEmptyStateProps> = ({ title, description }) => (
  <div
    className={`rounded-md border px-4 py-6 text-sm border-slate-200 bg-white text-slate-500 dark:border-slate-800 dark:bg-slate-900/25 dark:text-slate-500`}
  >
    <p className="font-semibold">{title}</p>
    <p className="mt-1 text-xs">{description}</p>
  </div>
);

type HistoryTimelineItemProps = {
  group: TaskHistoryGroup;
  index: number;
  totalGroups: number;
  isExpanded: boolean;
  locale: string;
  formatDateSafe: (value: string) => string;
  formatHistoryFieldLabel: (field?: string | null) => string;
  formatHistoryValue: (value?: string | null) => string;
  onToggle: () => void;
};

export const HistoryTimelineItem: React.FC<HistoryTimelineItemProps> = ({
  group,
  index,
  totalGroups,
  isExpanded,
  locale,
  formatDateSafe,
  formatHistoryFieldLabel,
  formatHistoryValue,
  onToggle,
}) => {
  const entry = group.representative;
  const isGrouped = group.entries.length > 1;
  // Name what changed (up to three fields) so a collapsed row is still informative.
  const changedFields = isGrouped
    ? Array.from(
        new Set(
          group.entries
            .map(item => (item.fieldChanged ? formatHistoryFieldLabel(item.fieldChanged) : ''))
            .filter(Boolean),
        ),
      )
    : [];
  const fieldList = changedFields.length
    ? `: ${changedFields.slice(0, 3).join(', ')}${changedFields.length > 3 ? ` +${changedFields.length - 3}` : ''}`
    : '.';
  const summary = isGrouped
    ? isTurkishLocale(locale)
      ? `${entry.actorName || 'Sistem'} ${group.entries.length} güncelleme yaptı${fieldList}`
      : `${entry.actorName || 'System'} made ${group.entries.length} updates${fieldList}`
    : describeHistoryEntry(entry, locale, formatHistoryFieldLabel, formatHistoryValue);

  return (
    <div className="flex gap-3 py-3">
      <div className="flex flex-col items-center">
        <div
          className={`mt-0.5 flex h-7 w-7 items-center justify-center rounded-full bg-tr-surface-hover text-tr-text-secondary`}
        >
          <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        </div>
        {index < totalGroups - 1 ? <div className={`mt-2 w-px flex-1 bg-slate-200 dark:bg-slate-800`} /> : null}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className={`text-sm leading-5 text-slate-800 dark:text-slate-200`}>{summary}</p>
          <span className={`whitespace-nowrap text-xs text-slate-500`}>{formatDateSafe(entry.createdAt)}</span>
        </div>
        {entry.actorDepartment ? <p className={`mt-0.5 text-xs text-slate-500`}>{entry.actorDepartment}</p> : null}

        {entry.fieldChanged || entry.oldValue || entry.newValue || entry.notes || isGrouped ? (
          <div className="mt-2">
            <button
              type="button"
              onClick={onToggle}
              className={`rounded-md px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-900 dark:hover:text-slate-200`}
            >
              {translate(locale, isExpanded ? 'ui.taskHistoryPanel.hideDetails' : 'ui.taskHistoryPanel.showDetails')}
            </button>
          </div>
        ) : null}

        {isExpanded ? (
          <div
            className={`mt-2 rounded-md border px-3 py-2 text-xs border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-900/45 dark:text-slate-400`}
          >
            <div className="space-y-2">
              {group.entries.map((groupEntry, groupIndex) => (
                <div key={groupEntry.id ?? `${group.key}-${groupIndex}`} className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">{formatHistoryActionType(groupEntry.actionType, locale)}</span>
                  {groupEntry.fieldChanged ? <span>{formatHistoryFieldLabel(groupEntry.fieldChanged)}</span> : null}
                  {groupEntry.oldValue || groupEntry.newValue ? (
                    <span>
                      {formatHistoryFieldValue(
                        groupEntry.fieldChanged,
                        groupEntry.oldValue,
                        locale,
                        formatHistoryValue,
                      )}{' '}
                      {'→'}{' '}
                      {formatHistoryFieldValue(
                        groupEntry.fieldChanged,
                        groupEntry.newValue,
                        locale,
                        formatHistoryValue,
                      )}
                    </span>
                  ) : null}
                  <span className={'text-slate-400 dark:text-slate-600'}>{formatDateSafe(groupEntry.createdAt)}</span>
                  {groupEntry.notes ? <span className="basis-full">{groupEntry.notes}</span> : null}
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
};

export default TaskHistoryPanel;
