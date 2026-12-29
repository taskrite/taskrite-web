import clsx from 'clsx';
import UserAvatar from '@/components/ui/UserAvatar';
import { translate, type Locale } from '@/i18n';
import type { ChatGroup } from '../../types';

export type RailConversation = {
  group: ChatGroup;
  label: string;
  /** Direct messages: the other person, for the avatar. */
  person?: { username: string; avatarUrl?: string } | null;
  unread: number;
};

type Props = {
  locale: Locale;
  isDark: boolean;
  conversations: RailConversation[];
  selectedId: number | null;
  onExpand: () => void;
  onSelect: (group: ChatGroup) => void;
};

/** The conversation list folded to icons, for widths where the conversation needs the room (below 1280px). */
export function ChatConversationRail({ locale, isDark, conversations, selectedId, onExpand, onSelect }: Props) {
  const t = (key: string, values?: Record<string, string | number>) =>
    translate(locale, `chatNavigation.${key}`, values);
  return (
    <nav className="chat-rail flex h-full w-[72px] flex-col items-center gap-2 py-4" aria-label={t('railLabel')}>
      <button
        type="button"
        onClick={onExpand}
        aria-label={t('railExpand')}
        title={t('railExpand')}
        className="inline-flex h-9 w-9 flex-none items-center justify-center rounded-lg border border-slate-300 bg-white text-tr-text-secondary transition hover:text-tr-text-primary dark:border-slate-700 dark:bg-slate-900"
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M6 6l6 6-6 6M13 6l6 6-6 6" />
        </svg>
      </button>
      <ul className="flex min-h-0 w-full flex-1 flex-col items-center gap-2 overflow-y-auto pt-2">
        {conversations.map(({ group, label, person, unread }) => {
          const selected = group.id === selectedId;
          const name = unread > 0 ? t('railUnread', { name: label, count: unread }) : label;
          return (
            <li key={group.id}>
              <button
                type="button"
                onClick={() => onSelect(group)}
                aria-label={name}
                title={name}
                aria-current={selected ? 'true' : undefined}
                className={clsx(
                  'relative inline-flex h-10 w-10 items-center justify-center text-[14px] font-semibold transition',
                  group.isGroup ? 'rounded-[10px]' : 'rounded-full',
                  selected
                    ? 'border-2 border-blue-600 bg-blue-100 text-blue-800 dark:bg-blue-500/20 dark:text-blue-100'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700',
                  group.isMuted && !selected && 'opacity-60',
                )}
              >
                {group.isGroup || !person ? (
                  <span aria-hidden="true">#</span>
                ) : (
                  <UserAvatar
                    displayName={label}
                    username={person.username}
                    profileImageUrl={person.avatarUrl}
                    size="sm"
                    roundedClassName="rounded-full"
                    isDark={isDark}
                    className="h-full w-full"
                  />
                )}
                {unread > 0 && (
                  <span
                    aria-hidden="true"
                    className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-slate-50 bg-blue-600 dark:border-slate-950"
                  />
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
