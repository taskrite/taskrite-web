import clsx from 'clsx';
import UserAvatar from '@/components/ui/UserAvatar';
import type { ChatGroup } from '../../types';
import type { PresenceStatus } from '../../utils/presence/presenceState';
import { GroupIcon } from '../ChatIcons';
import { AuthenticatedImage } from '../media/AuthenticatedImage';

/** The other person of a direct conversation. */
export type HeaderDirectTarget = {
  displayName: string;
  username?: string;
  avatarUrl?: string | null;
  presence?: PresenceStatus;
};

type Props = { group: ChatGroup; directTarget?: HeaderDirectTarget | null; isDark: boolean };

function AvatarContent({ group, directTarget, isDark, shape }: Props & { shape: string }) {
  if (group.photoUrl)
    return (
      <AuthenticatedImage
        src={group.photoUrl}
        alt={group.name}
        className={clsx('h-full w-full object-cover', shape)}
        fallback={<GroupIcon className="w-5 h-5" strokeWidth="1.8" />}
      />
    );
  if (group.isGroup) return <GroupIcon className="h-4 w-4" />;
  return (
    <UserAvatar
      displayName={directTarget ? directTarget.displayName : group.name}
      username={directTarget?.username}
      profileImageUrl={directTarget?.avatarUrl}
      size="md"
      presence={directTarget?.presence}
      roundedClassName="rounded-full"
      isDark={isDark}
      className="h-full w-full"
    />
  );
}

/** Photo of the conversation: its own photo, the group icon, or the other person's avatar. */
export function HeaderAvatar({ group, directTarget, isDark }: Props) {
  const shape = group.isGroup ? 'rounded-[10px]' : 'rounded-full';
  const plainBackground = group.isGroup ? 'bg-blue-600' : 'bg-slate-500 dark:bg-slate-700';
  return (
    <div
      className={clsx(
        'hidden h-9 w-9 flex-shrink-0 items-center justify-center text-xs font-bold text-white md:flex',
        shape,
        group.photoUrl ? 'bg-transparent' : plainBackground,
      )}
    >
      <AvatarContent group={group} directTarget={directTarget} isDark={isDark} shape={shape} />
    </div>
  );
}
