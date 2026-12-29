import UserAvatar from '@/components/ui/UserAvatar';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { CameraIcon } from './ProfileIcons';
import type { ThemeMode } from './ProfileSection';

export function AvatarAction({
  theme,
  displayName,
  username,
  avatarUrl,
  label,
  onClick,
  disabled,
}: {
  theme: ThemeMode;
  displayName: string;
  username?: string;
  avatarUrl: string | null;
  label: string;
  onClick: () => void;
  disabled: boolean;
}) {
  const workspace = getWorkspaceStyles(theme);
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="profile-avatar-action group relative h-20 w-20 shrink-0 rounded-xl text-left"
      aria-label={label}
    >
      <UserAvatar
        displayName={displayName}
        username={username}
        profileImageUrl={avatarUrl}
        size="md"
        roundedClassName="rounded-xl"
        className="h-20 w-20 text-xl"
        isDark={workspace.isDark}
      />
      <span className="absolute inset-0 flex items-center justify-center rounded-xl bg-slate-950/60 text-white opacity-0 transition group-hover:opacity-100 group-focus-visible:opacity-100">
        <CameraIcon />
      </span>
    </button>
  );
}
