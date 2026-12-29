import React from 'react';
import { EnterpriseModal } from '@/components/layout/EnterpriseShell';
import UserAvatar from '@/components/ui/UserAvatar';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { useProfileText } from '../hooks/useProfileText';
import { CameraIcon, CloseIcon } from './ProfileIcons';
import { smallButton, type ThemeMode } from './ProfileSection';

const AVATAR_MAX_SIZE = 5 * 1024 * 1024;
const AVATAR_ACCEPTED_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];

export function AvatarEditorModal({
  theme,
  open,
  displayName,
  username,
  avatarUrl,
  isSaving,
  errorMessage,
  onClose,
  onSave,
}: {
  theme: ThemeMode;
  open: boolean;
  displayName: string;
  username?: string;
  avatarUrl: string | null;
  isSaving: boolean;
  errorMessage: string;
  onClose: () => void;
  onSave: (file: File) => void;
}) {
  const label = useProfileText();
  const workspace = getWorkspaceStyles(theme);
  const [file, setFile] = React.useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    if (!open) {
      setFile(null);
      setError(null);
      setPreviewUrl(null);
    }
  }, [open]);

  React.useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  if (!open) return null;

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const nextFile = event.target.files?.[0] ?? null;
    event.target.value = '';
    setError(null);
    if (!nextFile) return;
    setFile(null);
    setPreviewUrl(null);
    if (!AVATAR_ACCEPTED_TYPES.includes(nextFile.type)) {
      setError(label('chooseSupportedImageFile'));
      return;
    }
    if (nextFile.size > AVATAR_MAX_SIZE) {
      setError(label('imageExceeds5Mb'));
      return;
    }
    setFile(nextFile);
  };

  return (
    <EnterpriseModal
      open={open}
      onClose={onClose}
      busy={isSaving}
      theme={theme}
      ariaLabel={label('profilePhoto')}
      className="profile-dialog max-w-md"
    >
      <header className={`flex items-center justify-between border-b px-5 py-4 ${workspace.border}`}>
        <div>
          <h2 id="avatar-editor-title" className={`text-lg font-semibold ${workspace.textPrimary}`}>
            {label('profilePhoto')}
          </h2>
          <p className={`mt-1 text-xs ${workspace.textSecondary}`}>{label('pngJpgWebpGif')}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          disabled={isSaving}
          className={`rounded-md p-2 transition ${workspace.buttonGhost}`}
          aria-label={label('close')}
        >
          <CloseIcon />
        </button>
      </header>
      <div className="p-5">
        <div className="flex flex-col items-center gap-4">
          {previewUrl ? (
            <img src={previewUrl} alt={label('profilePhoto')} className="h-28 w-28 rounded-2xl object-cover" />
          ) : (
            <UserAvatar
              displayName={displayName}
              username={username}
              profileImageUrl={avatarUrl}
              size="lg"
              roundedClassName="rounded-2xl"
              className="h-28 w-28 text-3xl"
              isDark={workspace.isDark}
            />
          )}
          <input
            ref={fileInputRef}
            type="file"
            disabled={isSaving}
            aria-label={label('chooseImage')}
            accept={AVATAR_ACCEPTED_TYPES.join(',')}
            className="hidden"
            onChange={handleFileChange}
          />
          <button
            type="button"
            disabled={isSaving}
            onClick={() => fileInputRef.current?.click()}
            className={smallButton(theme)}
          >
            <CameraIcon />
            {label('chooseImage')}
          </button>
          {file ? <p className={`max-w-full truncate text-xs ${workspace.textMuted}`}>{file.name}</p> : null}
          {error || errorMessage ? (
            <p role="alert" className="profile-field-error">
              {error || errorMessage}
            </p>
          ) : null}
        </div>
      </div>
      <footer className={`profile-actions justify-end border-t px-5 py-4 ${workspace.border}`}>
        <button type="button" onClick={onClose} disabled={isSaving} className={smallButton(theme)}>
          {label('cancel')}
        </button>
        <button
          type="button"
          onClick={() => file && onSave(file)}
          disabled={!file || isSaving}
          className="tr-button-primary inline-flex h-9 items-center justify-center rounded-md bg-blue-600 px-4 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-60"
        >
          {isSaving ? label('uploading') : label('savePhoto')}
        </button>
      </footer>
    </EnterpriseModal>
  );
}
