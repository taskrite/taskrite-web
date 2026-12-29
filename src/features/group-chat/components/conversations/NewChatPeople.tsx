import clsx from 'clsx';
import UserAvatar from '@/components/ui/UserAvatar';
import type { ChatUserSummary } from '../../types';
import { displayNameOf } from '../../utils/chatUserUtils';
import type { PresenceStatus } from '../../utils/presence/presenceState';

/** Somebody already chosen for the new conversation, with a button to take them out again. */
export function SelectedPersonChip({
  person,
  removeLabel,
  disabled,
  isDark,
  onRemove,
}: {
  person: ChatUserSummary;
  removeLabel: string;
  disabled: boolean;
  isDark: boolean;
  onRemove: () => void;
}) {
  return (
    <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-blue-50 pl-1 pr-1.5 text-[13px] text-blue-800 dark:bg-blue-500/15 dark:text-blue-200">
      <UserAvatar
        displayName={displayNameOf(person)}
        username={person.username}
        profileImageUrl={person.avatarUrl}
        size="xs"
        isDark={isDark}
      />
      {displayNameOf(person)}
      <button type="button" disabled={disabled} aria-label={removeLabel} onClick={onRemove} className="px-0.5">
        ✕
      </button>
    </span>
  );
}

/** One person in the list below the box. */
export function PersonOption({
  person,
  presence,
  onlineLabel,
  highlighted,
  disabled,
  isDark,
  onChoose,
  onHover,
}: {
  person: ChatUserSummary;
  presence: PresenceStatus;
  onlineLabel: string;
  /** The one that Enter would add. */
  highlighted: boolean;
  disabled: boolean;
  isDark: boolean;
  onChoose: () => void;
  onHover: () => void;
}) {
  return (
    <li id={personOptionId(person)} role="option" aria-selected={highlighted}>
      <button
        type="button"
        disabled={disabled}
        onClick={onChoose}
        onMouseEnter={onHover}
        className={clsx(
          'flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition',
          highlighted ? 'bg-slate-100 dark:bg-slate-900' : 'hover:bg-slate-50 dark:hover:bg-slate-900',
        )}
      >
        <UserAvatar
          displayName={displayNameOf(person)}
          username={person.username}
          profileImageUrl={person.avatarUrl}
          size="sm"
          presence={presence}
          isDark={isDark}
        />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium text-tr-text-primary">{displayNameOf(person)}</span>
          <span className="block truncate text-[12px] text-tr-text-tertiary">
            @{person.username}
            {presence === 'online' ? ` · ${onlineLabel}` : ''}
          </span>
        </span>
        {highlighted && <span className="text-[12px] text-tr-text-tertiary">Enter</span>}
      </button>
    </li>
  );
}

export const personOptionId = (person: ChatUserSummary) => `chat-new-chat-person-${person.id}`;
