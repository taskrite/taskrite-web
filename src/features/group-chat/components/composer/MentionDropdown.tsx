import React from 'react';
import clsx from 'clsx';
import UserAvatar from '@/components/ui/UserAvatar';
import { displayNameOf } from '../../utils/chatUserUtils';

type MentionUser = {
  id: number;
  username: string;
  name?: string;
  surname?: string;
  avatarUrl?: string | null;
  profileImageUrl?: string | null;
};

type MentionDropdownProps = {
  dropdownRef: React.RefObject<HTMLDivElement | null>;
  users: MentionUser[];
  selectedIndex: number;
  isDark: boolean;
  id: string;
  label: string;
  onSelect: (user: MentionUser) => void;
};

export function MentionDropdown({
  dropdownRef,
  users,
  selectedIndex,
  isDark,
  id,
  label,
  onSelect,
}: MentionDropdownProps) {
  if (users.length === 0) return null;

  return (
    <div
      ref={dropdownRef}
      className="absolute bottom-full left-0 z-50 mb-2 max-h-60 w-72 overflow-y-auto rounded-md border p-1 shadow-lg border-tr-border bg-tr-surface"
      role="listbox"
      id={id}
      aria-label={label}
    >
      {users.map((user, index) => {
        const displayName = displayNameOf(user);

        return (
          <button
            key={user.id}
            type="button"
            onClick={() => onSelect(user)}
            role="option"
            id={`${id}-${index}`}
            tabIndex={-1}
            aria-selected={index === selectedIndex}
            className={clsx(
              'flex w-full items-center gap-2 rounded px-2.5 py-2 text-left text-sm transition',
              index === selectedIndex
                ? 'bg-blue-50 text-slate-900 dark:bg-blue-500/15 dark:text-slate-100'
                : 'text-tr-text-secondary hover:bg-tr-surface-hover',
            )}
          >
            <UserAvatar
              displayName={displayName}
              username={user.username}
              profileImageUrl={user.avatarUrl ?? user.profileImageUrl}
              size="sm"
              roundedClassName="rounded-full"
              isDark={isDark}
            />
            <div className="min-w-0 flex-1">
              <div className="font-medium truncate">{displayName}</div>
              <div className="text-xs truncate text-tr-text-tertiary">@{user.username}</div>
            </div>
          </button>
        );
      })}
    </div>
  );
}

export type { MentionUser };
