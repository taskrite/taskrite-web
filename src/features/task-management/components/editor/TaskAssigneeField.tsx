import React from 'react';
import { translate, translateFor } from '@/i18n';
import UserAvatar from '@/components/ui/UserAvatar';
import type { AssigneeOption, ProjectUserOption, Task, TeamWorkloadInsight } from '../../types';

type TaskAssigneeFieldProps = {
  error?: string;
  formData: Partial<Task>;
  visibleAssignees: AssigneeOption[];
  projectUsers: ProjectUserOption[];
  recommendedAssignees: TeamWorkloadInsight[];
  selectedAssigneeWorkload: TeamWorkloadInsight | null;
  selectedAssigneeRank: number | null;
  suggestedAssigneeGap: number;
  leastBusyAssignee: TeamWorkloadInsight | null;
  theme: string;
  locale: string;
  t: (key: string) => string;
  onFormDataChange: (next: Partial<Task>) => void;
};

export default function TaskAssigneeField({
  error,
  formData,
  visibleAssignees,
  projectUsers,
  recommendedAssignees,
  selectedAssigneeWorkload,
  selectedAssigneeRank,
  suggestedAssigneeGap,
  leastBusyAssignee,
  theme,
  locale,
  t,
  onFormDataChange,
}: TaskAssigneeFieldProps) {
  const isDark = theme === 'dark';
  const [assigneeDropdownOpen, setAssigneeDropdownOpen] = React.useState(false);
  const [query, setQuery] = React.useState('');
  const [workloadOpen, setWorkloadOpen] = React.useState(false);
  const triggerRef = React.useRef<HTMLButtonElement | null>(null);
  const searchRef = React.useRef<HTMLInputElement | null>(null);
  const [dropdownStyle, setDropdownStyle] = React.useState<React.CSSProperties>({});
  const assigneeId = React.useId();
  React.useLayoutEffect(() => {
    if (!assigneeDropdownOpen) return;
    const update = () => {
      const rect = triggerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const below = window.innerHeight - rect.bottom - 12;
      const above = rect.top - 12;
      const upward = below < 250 && above > below;
      setDropdownStyle({
        position: 'fixed',
        left: Math.max(8, Math.min(rect.left, window.innerWidth - rect.width - 8)),
        width: Math.min(rect.width, window.innerWidth - 16),
        ...(upward ? { bottom: window.innerHeight - rect.top + 4 } : { top: rect.bottom + 4 }),
        maxHeight: Math.max(100, Math.min(380, upward ? above : below)),
        zIndex: 90,
      });
    };
    update();
    searchRef.current?.focus();
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
    };
  }, [assigneeDropdownOpen]);
  const dropdownRef = React.useRef<HTMLDivElement | null>(null);
  const selectedAssignee = visibleAssignees.find(
    projectUser => projectUser.principalId === formData.assigneePrincipalId,
  );
  const filteredAssignees = React.useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return visibleAssignees;
    return visibleAssignees.filter(
      assignee => assignee.name.toLowerCase().includes(term) || assignee.username?.toLowerCase().includes(term),
    );
  }, [query, visibleAssignees]);

  React.useEffect(() => {
    if (!assigneeDropdownOpen) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (!dropdownRef.current?.contains(event.target as Node)) {
        setAssigneeDropdownOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, [assigneeDropdownOpen]);

  const assignUser = (member: TeamWorkloadInsight) => {
    const suggestedUser = projectUsers.find(userItem => userItem.userId === member.userId);
    onFormDataChange({
      ...formData,
      assigneePrincipalId: suggestedUser?.principalId,
      assigneeId: member.userId,
      assigneeUserId: member.userId,
      assigneeType: 'USER',
      assignee: member.name,
    });
  };

  const selectAssignee = (selectedUser: AssigneeOption | null) => {
    onFormDataChange({
      ...formData,
      assigneePrincipalId: selectedUser?.principalId || undefined,
      assigneeId: selectedUser?.userId,
      assigneeUserId: selectedUser?.userId ?? null,
      assigneeType: selectedUser?.type || null,
      assignee: selectedUser?.name || '',
    });
    setAssigneeDropdownOpen(false);
    triggerRef.current?.focus();
  };

  return (
    <div>
      <label
        htmlFor={assigneeId}
        className={`mb-2 block text-[12px] font-bold uppercase tracking-[0.12em] text-slate-600 dark:text-slate-400`}
      >
        <span className="flex items-center gap-2">
          <span>{t('taskManagement.assignedPersonLabel')}</span>
        </span>
      </label>
      <div
        className={`relative ${assigneeDropdownOpen ? 'z-[80]' : 'z-10'}`}
        ref={dropdownRef}
        onKeyDown={event => {
          if (event.key === 'Escape' && assigneeDropdownOpen) {
            event.preventDefault();
            event.stopPropagation();
            setAssigneeDropdownOpen(false);
            triggerRef.current?.focus();
          }
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            if (!assigneeDropdownOpen) {
              setAssigneeDropdownOpen(true);
              return;
            }
            const options = Array.from(
              dropdownRef.current?.querySelectorAll<HTMLButtonElement>('[data-assignee-option]') ?? [],
            );
            if (!options.length) return;
            const current = options.indexOf(document.activeElement as HTMLButtonElement);
            options[(current + (event.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length]?.focus();
          }
        }}
      >
        <button
          type="button"
          ref={triggerRef}
          id={assigneeId}
          aria-describedby={error ? `${assigneeId}-error` : undefined}
          aria-controls={assigneeDropdownOpen ? `${assigneeId}-options` : undefined}
          onClick={() => setAssigneeDropdownOpen(current => !current)}
          className={`inline-flex min-h-[40px] w-full items-center gap-2 rounded-md border px-3 text-left transition-all focus:ring-2 border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50 focus:border-sky-400 focus:ring-sky-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:border-slate-600 dark:hover:bg-slate-900 dark:focus:border-sky-500 dark:focus:ring-sky-500/20`}
          aria-expanded={assigneeDropdownOpen}
        >
          {selectedAssignee ? (
            <>
              <UserAvatar
                displayName={selectedAssignee.name}
                username={selectedAssignee.username}
                profileImageUrl={selectedAssignee.avatarUrl ?? selectedAssignee.profileImageUrl}
                size="sm"
                isDark={isDark}
              />
              <div className="min-w-0 flex-1">
                <div className={`truncate text-sm font-semibold text-tr-text-primary`}>{selectedAssignee.name}</div>
                <div className={`mt-0.5 truncate text-[11px] font-medium text-tr-text-tertiary`}>
                  {selectedAssignee.username || 'User'}
                </div>
              </div>
            </>
          ) : (
            <>
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-500 dark:bg-slate-700/85 dark:text-slate-300`}
              >
                <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M15 19a6 6 0 0 0-12 0m12 0a6 6 0 0 1 12 0m-12 0h12M9 7a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm12 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z"
                  />
                </svg>
              </span>
              <div className="min-w-0 flex-1">
                <div className={`truncate text-sm font-medium text-tr-text-secondary`}>
                  {translateFor(locale.startsWith('tr'), 'ui.taskAssigneeField.unassigned')}
                </div>
              </div>
            </>
          )}
          <svg
            className={`h-3.5 w-3.5 shrink-0 text-tr-text-tertiary`}
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth="2"
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="m6 9 6 6 6-6" />
          </svg>
        </button>

        {assigneeDropdownOpen && (
          <div
            id={`${assigneeId}-options`}
            data-dialog-popover
            style={dropdownStyle}
            className={`flex flex-col overflow-hidden rounded-xl border shadow-lg border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950`}
          >
            <div className={`flex items-center justify-between border-b px-3.5 py-2.5 border-tr-border`}>
              <span className={`text-xs font-semibold uppercase text-tr-text-tertiary`}>
                {t('taskManagement.assignedTo')}
              </span>
              {selectedAssignee ? (
                <button
                  type="button"
                  onClick={() => selectAssignee(null)}
                  className={`text-xs font-semibold text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200`}
                >
                  {translateFor(locale.startsWith('tr'), 'ui.taskAssigneeField.unassign')}
                </button>
              ) : null}
            </div>
            <div className={`border-b px-3 py-2 border-tr-border`}>
              <input
                ref={searchRef}
                aria-label={translateFor(locale.startsWith('tr'), 'ui.taskAssigneeField.searchAssignees')}
                value={query}
                onChange={event => setQuery(event.target.value)}
                placeholder={translateFor(locale.startsWith('tr'), 'ui.taskAssigneeField.searchAssignees')}
                className={`h-8 w-full rounded-md border px-2.5 text-xs font-medium outline-none border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 focus:border-sky-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-sky-500`}
              />
            </div>
            <div className="min-h-0 max-h-[280px] overflow-y-auto py-1.5">
              {filteredAssignees.length > 0 ? (
                filteredAssignees.map(projectUser => {
                  const selected = projectUser.principalId === formData.assigneePrincipalId;
                  return (
                    <button
                      aria-label={projectUser.name}
                      data-assignee-option
                      aria-pressed={selected}
                      key={`${projectUser.type}-${projectUser.principalId}`}
                      type="button"
                      onClick={() => selectAssignee(projectUser)}
                      className={`flex w-full items-center gap-2.5 px-3.5 py-2 text-left transition ${
                        selected
                          ? 'bg-slate-50 dark:bg-slate-900/95'
                          : 'hover:bg-slate-50/80 dark:hover:bg-slate-900/70'
                      }`}
                    >
                      <UserAvatar
                        displayName={projectUser.name}
                        username={projectUser.username}
                        profileImageUrl={projectUser.avatarUrl ?? projectUser.profileImageUrl}
                        size="sm"
                        isDark={isDark}
                        className="h-7 w-7"
                      />
                      <span
                        className={`min-w-0 flex-1 truncate text-xs font-semibold text-slate-800 dark:text-slate-200`}
                      >
                        {projectUser.name}
                      </span>
                      <span
                        className={`flex h-4.5 w-4.5 items-center justify-center rounded-full border ${
                          selected
                            ? 'border-sky-300 bg-sky-50 text-sky-600 dark:border-sky-500 dark:bg-sky-500/20 dark:text-sky-300'
                            : 'border-slate-300 text-slate-300 dark:border-slate-700 dark:text-slate-600'
                        }`}
                      >
                        {selected ? (
                          <svg
                            className="h-3 w-3"
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                            strokeWidth="2.5"
                          >
                            <path strokeLinecap="round" strokeLinejoin="round" d="m5 13 4 4L19 7" />
                          </svg>
                        ) : null}
                      </span>
                    </button>
                  );
                })
              ) : (
                <div className={`px-3.5 py-3 text-xs text-slate-500`}>
                  {translateFor(locale.startsWith('tr'), 'ui.taskAssigneeField.noAssigneesFound')}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {error && (
        <p id={`${assigneeId}-error`} role="alert" className="mt-1.5 text-xs text-rose-500">
          {error}
        </p>
      )}
      <div className="mt-2">
        <button
          type="button"
          onClick={() => setWorkloadOpen(current => !current)}
          className={`inline-flex h-8 items-center gap-2 rounded-md border px-2.5 text-xs font-semibold transition-all border-tr-border bg-tr-surface text-tr-text-secondary hover:bg-tr-surface-hover`}
          aria-expanded={workloadOpen}
        >
          <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 19V9m5 10V5m5 14v-7m5 7V8" />
          </svg>
          {translateFor(locale.startsWith('tr'), 'ui.taskAssigneeField.teamWorkload')}
        </button>
      </div>

      {workloadOpen && (
        <div
          className={`mt-3 rounded-md border p-3.5 border-slate-200/80 bg-slate-50/80 dark:border-slate-800 dark:bg-slate-950/70`}
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className={`text-[11px] font-bold uppercase tracking-[0.16em] text-tr-text-tertiary`}>
                {translate(locale, 'ui.taskAssigneeField.teamWorkloadSuggestion')}
              </p>
              <p className={`mt-1 text-[12px] leading-5 text-tr-text-tertiary`}>
                {getWorkloadMessage({
                  selectedAssigneeWorkload,
                  selectedAssigneeRank,
                  suggestedAssigneeGap,
                  leastBusyAssignee,
                  locale,
                })}
              </p>
            </div>
            {leastBusyAssignee && (
              <button
                type="button"
                onClick={() => assignUser(leastBusyAssignee)}
                className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-semibold transition-all bg-sky-50 text-sky-700 hover:bg-sky-100 dark:bg-sky-500/12 dark:text-sky-300 dark:hover:bg-sky-500/20`}
              >
                {translate(locale, 'ui.taskAssigneeField.assignSuggested')}
              </button>
            )}
          </div>

          <div className="mt-3 grid gap-2">
            {recommendedAssignees.length > 0 ? (
              recommendedAssignees.map((member, index) => {
                const active = member.userId === formData.assigneeId;
                const suggestedUser = projectUsers.find(userItem => userItem.userId === member.userId);
                return (
                  <button
                    key={member.userId}
                    type="button"
                    onClick={() => assignUser(member)}
                    className={`flex items-center justify-between gap-3 rounded-2xl border px-3.5 py-3 text-left transition-all ${
                      active
                        ? 'border-sky-300 bg-sky-50 dark:border-sky-500/50 dark:bg-sky-500/10'
                        : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900/70 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <UserAvatar
                        displayName={member.name}
                        username={suggestedUser?.username}
                        profileImageUrl={
                          member.avatarUrl ??
                          member.profileImageUrl ??
                          suggestedUser?.avatarUrl ??
                          suggestedUser?.profileImageUrl
                        }
                        size="md"
                        roundedClassName="rounded-2xl"
                        isDark={isDark}
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className={`truncate text-sm font-semibold text-tr-text-primary`}>{member.name}</p>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[11px] font-bold uppercase tracking-[0.14em] ${
                              index === 0
                                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/12 dark:text-emerald-300'
                                : 'bg-tr-surface-hover text-tr-text-tertiary'
                            }`}
                          >
                            {index === 0 ? translate(locale, 'ui.taskAssigneeField.bestFit') : `${index + 1}`}
                          </span>
                        </div>
                        <p className={`mt-1 text-[11px] text-tr-text-tertiary`}>
                          {translate(locale, 'auto.taskAssignee_workloadSummary', {
                            openTasks: member.openTasks,
                            storyPoints: member.storyPoints,
                            urgentTasks: member.urgentTasks,
                          })}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className={`text-[11px] font-bold uppercase tracking-[0.16em] text-tr-text-tertiary`}>
                        {translate(locale, 'ui.taskAssigneeField.dueSoon')}
                      </p>
                      <p className={`mt-1 text-sm font-semibold text-tr-text-primary`}>{member.dueSoonTasks}</p>
                    </div>
                  </button>
                );
              })
            ) : (
              <div
                className={`rounded-2xl border px-3.5 py-3 text-[12px] leading-5 border-slate-200 bg-white text-slate-500 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-400`}
              >
                {translate(locale, 'ui.taskAssigneeField.thereNotEnoughTeam')}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function getWorkloadMessage({
  selectedAssigneeWorkload,
  selectedAssigneeRank,
  suggestedAssigneeGap,
  leastBusyAssignee,
  locale,
}: {
  selectedAssigneeWorkload: TeamWorkloadInsight | null;
  selectedAssigneeRank: number | null;
  suggestedAssigneeGap: number;
  leastBusyAssignee: TeamWorkloadInsight | null;
  locale: string;
}) {
  if (!selectedAssigneeWorkload) {
    return translate(locale, 'ui.taskAssigneeField.reviewTeamWorkloadBefore');
  }

  if (selectedAssigneeRank === 1) {
    return translate(locale, 'auto.taskAssignee_bestFit', { name: selectedAssigneeWorkload.name });
  }

  if (suggestedAssigneeGap > 0 && leastBusyAssignee) {
    return translate(locale, 'auto.taskAssignee_considerAlternative', {
      name: selectedAssigneeWorkload.name,
      openTasks: selectedAssigneeWorkload.openTasks,
      alternative: leastBusyAssignee.name,
    });
  }

  return translate(locale, 'auto.taskAssignee_averageLoad', { name: selectedAssigneeWorkload.name });
}
