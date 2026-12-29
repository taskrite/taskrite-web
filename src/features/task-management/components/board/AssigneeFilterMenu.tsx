import React from 'react';
import UserAvatar from '@/components/ui/UserAvatar';
import { translate } from '@/i18n';
import { assigneeSelectionLabel } from '../../utils/board/boardFilterState';
import type { BoardFilter } from '../../utils/board/boardViews';
import type { TaskBoardAssigneeFilterOption } from '../../utils/board/boardSelectors';
import { UNASSIGNED_FILTER_VALUE } from '../../utils/taskAssignee';

/** How many faces the trigger shows before "+N". */
const AVATAR_PREVIEW = 3;

type AssigneeFilterMenuProps = {
  theme: string;
  locale: string;
  t: (key: string) => string;
  filter: BoardFilter;
  setFilter: React.Dispatch<React.SetStateAction<BoardFilter>>;
  options: TaskBoardAssigneeFilterOption[];
  open: boolean;
  onToggle: () => void;
  anchorRef: React.RefObject<HTMLDivElement | null>;
};

export function AssigneeFilterMenu({
  theme,
  locale,
  t,
  filter,
  setFilter,
  options,
  open,
  onToggle,
  anchorRef,
}: AssigneeFilterMenuProps) {
  const listId = React.useId();
  const people = options.filter(option => option.value !== UNASSIGNED_FILTER_VALUE);
  const toggleAssignee = (value: string) =>
    setFilter({
      ...filter,
      myTasks: false,
      assignees: filter.assignees.includes(value)
        ? filter.assignees.filter(assigneeName => assigneeName !== value)
        : [...filter.assignees, value],
    });
  return (
    <div className={`task-filter-anchor relative ${open ? 'z-[120]' : 'z-10'}`} ref={anchorRef}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        onClick={onToggle}
        className="task-filter-trigger task-person-trigger inline-flex w-full items-center gap-2 rounded-md border px-2.5 pr-3 text-left"
      >
        {filter.assignees.length > 0 ? (
          <>
            <div className="flex shrink-0 items-center gap-0.5" aria-hidden="true">
              {filter.assignees.slice(0, AVATAR_PREVIEW).map(assigneeName => {
                const option = options.find(item => item.value === assigneeName);
                return (
                  <UserAvatar
                    key={assigneeName}
                    displayName={assigneeName === UNASSIGNED_FILTER_VALUE ? undefined : option?.label || assigneeName}
                    profileImageUrl={option?.avatarUrl ?? option?.profileImageUrl}
                    size="xs"
                    isDark={theme === 'dark'}
                  />
                );
              })}
            </div>
            <div className="min-w-0 flex-1">
              <div
                className={`truncate text-xs font-semibold ${theme === 'dark' ? 'text-slate-100' : 'text-slate-800'}`}
              >
                {assigneeSelectionLabel(filter.assignees, options, t)}
              </div>
            </div>
          </>
        ) : (
          <>
            <span className="task-person-stack" aria-hidden="true">
              {people.slice(0, AVATAR_PREVIEW).map(option => (
                <UserAvatar
                  key={option.userId ?? option.value}
                  displayName={option.label}
                  profileImageUrl={option.avatarUrl ?? option.profileImageUrl}
                  size="xs"
                  isDark={theme === 'dark'}
                />
              ))}
              {people.length > AVATAR_PREVIEW && (
                <span className="task-person-more">+{people.length - AVATAR_PREVIEW}</span>
              )}
            </span>
            <span className="truncate text-xs font-semibold">{translate(locale, 'taskWorkspace.assigneeFilter')}</span>
          </>
        )}
      </button>

      {open && (
        <div
          id={listId}
          className="task-filter-popover task-person-popover absolute top-full z-[130] mt-2 overflow-hidden rounded-xl border shadow-lg"
        >
          <div
            className={`flex items-center justify-between border-b px-3.5 py-2.5 ${theme === 'dark' ? 'border-slate-800' : 'border-slate-200'}`}
          >
            <span
              className={`text-xs font-semibold uppercase ${theme === 'dark' ? 'text-slate-500' : 'text-slate-400'}`}
            >
              {t('taskManagement.assignedTo')}
            </span>
            {filter.assignees.length > 0 && (
              <button
                type="button"
                onClick={() => setFilter({ ...filter, assignees: [] })}
                className={`text-xs font-semibold ${theme === 'dark' ? 'text-slate-400 hover:text-slate-200' : 'text-slate-500 hover:text-slate-700'}`}
              >
                {t('taskManagement.clearFilters')}
              </button>
            )}
          </div>
          <div className="max-h-[280px] overflow-y-auto py-1.5">
            {options.map(option => (
              <AssigneeOptionRow
                key={option.userId ?? option.value}
                option={option}
                theme={theme}
                selected={filter.assignees.includes(option.value)}
                onToggle={() => toggleAssignee(option.value)}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

type AssigneeOptionTone = { row: string; check: string };
const OPTION_TONES: Record<'dark' | 'light', Record<'selected' | 'idle', AssigneeOptionTone>> = {
  dark: {
    selected: { row: 'bg-slate-900/95', check: 'border-sky-500 bg-sky-500/20 text-sky-300' },
    idle: { row: 'hover:bg-slate-900/70', check: 'border-slate-700 text-slate-600' },
  },
  light: {
    selected: { row: 'bg-slate-50', check: 'border-sky-300 bg-sky-50 text-sky-600' },
    idle: { row: 'hover:bg-slate-50/80', check: 'border-slate-300 text-slate-300' },
  },
};

function AssigneeOptionRow({
  option,
  theme,
  selected,
  onToggle,
}: {
  option: TaskBoardAssigneeFilterOption;
  theme: string;
  selected: boolean;
  onToggle: () => void;
}) {
  const tone = OPTION_TONES[theme === 'dark' ? 'dark' : 'light'][selected ? 'selected' : 'idle'];
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onToggle}
      className={`flex w-full items-center gap-2.5 px-3.5 py-2 text-left transition ${tone.row}`}
    >
      <UserAvatar
        displayName={option.value === UNASSIGNED_FILTER_VALUE ? undefined : option.label}
        profileImageUrl={option.avatarUrl ?? option.profileImageUrl}
        size="sm"
        isDark={theme === 'dark'}
        className="h-7 w-7"
      />
      <span
        className={`min-w-0 flex-1 truncate text-xs font-semibold ${theme === 'dark' ? 'text-slate-200' : 'text-slate-800'}`}
      >
        {option.label}
      </span>
      <span className={`flex h-4.5 w-4.5 items-center justify-center rounded-full border ${tone.check}`}>
        {selected ? (
          <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
            <path strokeLinecap="round" strokeLinejoin="round" d="m5 13 4 4L19 7" />
          </svg>
        ) : null}
      </span>
    </button>
  );
}
