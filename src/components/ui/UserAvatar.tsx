import AuthenticatedImage from './AuthenticatedImage';
import React from 'react';
import clsx from 'clsx';
import { resolveProfileImageUrl } from '@/lib/images/profileImageUrl';
import type { PresenceStatus } from '@/features/group-chat/utils/presence/presenceState';

type UserAvatarSize = 'xs' | 'sm' | 'md' | 'lg';

type UserAvatarProps = {
  displayName?: string | null;
  username?: string | null;
  profileImageUrl?: string | null;
  size?: UserAvatarSize;
  presence?: PresenceStatus | boolean;
  className?: string;
  imageClassName?: string;
  roundedClassName?: string;
  isDark?: boolean;
};

const sizeClasses: Record<UserAvatarSize, string> = {
  xs: 'h-6 w-6 text-[11px]',
  sm: 'h-8 w-8 text-xs',
  md: 'h-10 w-10 text-sm',
  lg: 'h-16 w-16 text-lg',
};

const presenceClasses: Record<UserAvatarSize, string> = {
  xs: 'h-2 w-2 border',
  sm: 'h-3 w-3 border-2',
  md: 'h-3.5 w-3.5 border-2',
  lg: 'h-4 w-4 border-2',
};

const UNASSIGNED_NAMES = new Set(['atanmamış', 'atanmamis', 'unassigned', 'sahipsiz', 'unknown', '-']);

function buildInitials(displayName?: string | null, username?: string | null): string {
  const source = (displayName || username || '').trim();
  // "Atanmamış" / "Unassigned" is not a person: show the generic person icon instead of initials such as "AT".
  if (!source || UNASSIGNED_NAMES.has(source.toLocaleLowerCase('tr').replace(/\u0307/g, ''))) return '';

  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();

  return parts[0]?.slice(0, 2).toUpperCase() || '';
}

const UserAvatar: React.FC<UserAvatarProps> = ({
  displayName,
  username,
  profileImageUrl,
  size = 'sm',
  presence,
  className,
  imageClassName,
  roundedClassName = 'rounded-full',
}) => {
  const resolvedImageUrl = React.useMemo(() => resolveProfileImageUrl(profileImageUrl), [profileImageUrl]);
  const [failedUrl, setFailedUrl] = React.useState<string | null>(null);

  React.useEffect(() => {
    setFailedUrl(null);
  }, [resolvedImageUrl]);

  const imageUrl = resolvedImageUrl && failedUrl !== resolvedImageUrl ? resolvedImageUrl : undefined;
  const initials = buildInitials(displayName, username);
  const showPresence = presence !== undefined;
  const status = presence === true ? 'online' : presence === false ? 'offline' : (presence ?? 'unknown');
  const statusLabel = {
    online: 'Online',
    away: 'Away',
    busy: 'Busy',
    inCall: 'In Call',
    offline: 'Offline',
    unknown: 'Status unknown',
  }[status];
  const statusColor = {
    online: 'bg-emerald-500',
    away: 'bg-amber-500',
    busy: 'bg-red-500',
    inCall: 'bg-pink-500',
    offline: 'bg-slate-400',
    unknown: 'bg-slate-300',
  }[status];

  return (
    <span className={clsx('relative inline-flex flex-shrink-0 overflow-visible', sizeClasses[size], className)}>
      <span
        className={clsx(
          'flex h-full w-full items-center justify-center overflow-hidden font-bold text-white shadow-sm',
          roundedClassName,
          imageUrl ? 'bg-transparent shadow-none' : 'bg-slate-400 dark:bg-slate-600',
        )}
      >
        {imageUrl ? (
          <AuthenticatedImage
            src={imageUrl}
            fallback={
              <span
                className={clsx(
                  'flex h-full w-full items-center justify-center text-white',
                  'bg-slate-400 dark:bg-slate-600',
                )}
              >
                {initials}
              </span>
            }
            alt={displayName || username || 'User'}
            loading="lazy"
            className={clsx('h-full w-full object-cover', roundedClassName, imageClassName)}
            onError={() => setFailedUrl(imageUrl)}
          />
        ) : initials ? (
          <span className="flex h-full w-full items-center justify-center">{initials}</span>
        ) : (
          <svg className="h-1/2 w-1/2" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M15.75 7.5a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.5 20.25a7.5 7.5 0 0115 0"
            />
          </svg>
        )}
      </span>
      {showPresence && (
        <span
          aria-label={statusLabel}
          title={statusLabel}
          className={clsx(
            'absolute -bottom-0.5 -right-0.5 rounded-full',
            presenceClasses[size],
            'border-white dark:border-slate-950',
            statusColor,
          )}
        />
      )}
    </span>
  );
};

export default React.memo(UserAvatar);
