import { translate } from '@/i18n';
import './TypingIndicator.css';

import UserAvatar from '@/components/ui/UserAvatar';

export type TypingParticipant = {
  username: string;
  displayName: string;
  avatarUrl?: string | null;
};

type TypingIndicatorProps = {
  participants: TypingParticipant[];
  isDark: boolean;
  locale: string;
};

export function getTypingSummary(participants: TypingParticipant[]) {
  const names = participants.map(participant => participant.displayName || participant.username).filter(Boolean);

  if (names.length <= 2) return names.join(', ');
  return `${names.slice(0, 2).join(', ')} +${names.length - 2}`;
}

export function TypingIndicator({ participants, isDark, locale }: TypingIndicatorProps) {
  if (participants.length === 0) return null;

  const primary = participants[0];
  const summary = getTypingSummary(participants);

  return (
    <div className="pointer-events-none px-3 pb-1.5 pt-1 sm:px-4" aria-live="polite">
      <div className="mx-auto flex w-full items-end gap-2">
        <UserAvatar
          displayName={primary.displayName || primary.username}
          username={primary.username}
          profileImageUrl={primary.avatarUrl ?? undefined}
          size="sm"
          isDark={isDark}
        />
        <div className="flex min-w-0 items-end gap-2">
          <div
            className="flex h-8 items-center gap-1 rounded-2xl rounded-bl-md px-3 bg-white text-blue-600 shadow-sm dark:bg-slate-900 dark:text-blue-300 dark:shadow-none"
            aria-hidden="true"
          >
            {[0, 1, 2].map(index => (
              <span
                key={index}
                className="taskrite-typing-dot h-1.5 w-1.5 rounded-full bg-current"
                style={{ animation: `taskrite-typing-dot 1.25s ease-in-out ${index * 140}ms infinite` }}
              />
            ))}
          </div>
          <span className="mb-1 min-w-0 truncate text-[11px] text-slate-500">
            <span className="font-semibold text-tr-text-secondary">{summary}</span>{' '}
            {translate(locale, 'ui.groupChatPage.typing')}
          </span>
        </div>
      </div>
    </div>
  );
}
