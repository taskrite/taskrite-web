import React from 'react';
import { translateFor } from '@/i18n';
import UserAvatar from '@/components/ui/UserAvatar';
import CheckRounded from '@/components/icons/material/CheckRounded';
import SearchRounded from '@/components/icons/material/SearchRounded';
import { unassignedLabel } from '../../utils/taskAssignee';
import type { AssigneeOption } from '../../types';

type Props = {
  locale: string;
  isDark: boolean;
  options: AssigneeOption[];
  selectedPrincipalId: number | null;
  unassignedSelected: boolean;
  onSelect: (option: AssigneeOption | null) => void;
  onClose: () => void;
};

/** Assignee picker of the task properties panel: search and one list. */
export default function TaskAssigneePopover({
  locale,
  isDark,
  options,
  selectedPrincipalId,
  unassignedSelected,
  onSelect,
  onClose,
}: Props) {
  const tr = locale.startsWith('tr');
  const text = (key: string) => translateFor(tr, `ui.taskPropertiesInspector.${key}`);
  const [query, setQuery] = React.useState('');
  const searchRef = React.useRef<HTMLInputElement | null>(null);
  React.useEffect(() => {
    searchRef.current?.focus();
  }, []);
  const term = query.trim().toLocaleLowerCase(locale);
  const visible = term
    ? options.filter(
        option =>
          option.name.toLocaleLowerCase(locale).includes(term) || (option.username ?? '').toLowerCase().includes(term),
      )
    : options;

  return (
    <div
      className="task-assignee-popover"
      onKeyDown={event => {
        if (event.key === 'Escape') {
          event.preventDefault();
          event.stopPropagation();
          onClose();
        }
      }}
    >
      <div className="task-assignee-search">
        <SearchRounded fontSize={16} />
        <input
          ref={searchRef}
          value={query}
          onChange={event => setQuery(event.target.value)}
          placeholder={text('assigneeSearch')}
          aria-label={text('assigneeSearch')}
        />
      </div>
      <div className="task-assignee-list">
        {!term && (
          <button
            type="button"
            className="task-assignee-option"
            onClick={() => onSelect(null)}
            aria-label={unassignedLabel(locale)}
            aria-pressed={unassignedSelected}
          >
            <UserAvatar displayName={unassignedLabel(locale)} size="xs" isDark={isDark} />
            <span className="task-assignee-name">{unassignedLabel(locale)}</span>
            {unassignedSelected && <CheckRounded fontSize={16} className="task-assignee-check" />}
          </button>
        )}
        {visible.map(option => {
          const selected = selectedPrincipalId === option.principalId;
          return (
            <button
              key={`${option.type}-${option.principalId}`}
              type="button"
              className="task-assignee-option"
              aria-pressed={selected}
              onClick={() => onSelect(option)}
            >
              <UserAvatar
                displayName={option.name}
                username={option.username}
                profileImageUrl={option.avatarUrl ?? option.profileImageUrl}
                size="xs"
                isDark={isDark}
              />
              <span className="task-assignee-text">
                <span className="task-assignee-name">{option.name}</span>
                {option.username && <span className="task-assignee-sub">{option.username}</span>}
              </span>
              {selected && <CheckRounded fontSize={16} className="task-assignee-check" />}
            </button>
          );
        })}
        {term && !visible.length && <p className="task-assignee-empty">{text('assigneeNoResults')}</p>}
      </div>
    </div>
  );
}
