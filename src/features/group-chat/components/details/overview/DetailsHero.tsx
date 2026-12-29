import React from 'react';
import EditOutlined from '@/components/icons/material/EditOutlined';
import type { ChatGroup } from '../../../types';
import { chatPanelText } from '../../../utils/chatPanelText';
import { AuthenticatedImage } from '../../media/AuthenticatedImage';

export type NameEditing = {
  isEditingName: boolean;
  editedName: string;
  onStartEditName?: () => void;
  onEditedNameChange: (value: string) => void;
  onSaveName: () => void | Promise<void>;
  onCancelEditName?: () => void;
};

export type PhotoEditing = {
  photoUploading?: boolean;
  onUploadPhoto?: (file: File) => void | Promise<void>;
  onRemovePhoto?: () => void | Promise<void>;
};

function RenameForm({
  locale,
  editedName,
  onEditedNameChange,
  onSaveName,
  onCancelEditName,
}: { locale: string } & Omit<NameEditing, 'isEditingName' | 'onStartEditName'>) {
  return (
    <form
      className="chat-details-rename"
      onSubmit={event => {
        event.preventDefault();
        void onSaveName();
      }}
    >
      <input
        value={editedName}
        onChange={event => onEditedNameChange(event.target.value)}
        aria-label={chatPanelText(locale, 'rename')}
        autoFocus
        onKeyDown={event => {
          if (event.key === 'Escape') {
            event.preventDefault();
            onCancelEditName?.();
          }
        }}
      />
      <div>
        <button type="submit" className="is-primary">
          {chatPanelText(locale, 'save')}
        </button>
        {onCancelEditName && (
          <button type="button" onClick={onCancelEditName}>
            {chatPanelText(locale, 'cancel')}
          </button>
        )}
      </div>
    </form>
  );
}

function PhotoActions({
  locale,
  hasPhoto,
  photoUploading = false,
  onUploadPhoto,
  onRemovePhoto,
}: { locale: string; hasPhoto: boolean } & Omit<PhotoEditing, 'onUploadPhoto'> &
  Required<Pick<PhotoEditing, 'onUploadPhoto'>>) {
  const fileInput = React.useRef<HTMLInputElement>(null);
  const idleLabel = hasPhoto ? 'changePhoto' : 'uploadPhoto';
  return (
    <div className="chat-details-photo-actions">
      <input
        ref={fileInput}
        type="file"
        accept="image/*"
        hidden
        onChange={event => {
          const file = event.target.files?.[0];
          if (file) void onUploadPhoto(file);
          // Lets the same file be chosen again.
          event.currentTarget.value = '';
        }}
      />
      <button type="button" disabled={photoUploading} onClick={() => fileInput.current?.click()}>
        {chatPanelText(locale, photoUploading ? 'uploadingPhoto' : idleLabel)}
      </button>
      {hasPhoto && onRemovePhoto && (
        <button type="button" disabled={photoUploading} onClick={() => void onRemovePhoto()}>
          {chatPanelText(locale, 'removePhoto')}
        </button>
      )}
    </div>
  );
}

type DetailsHeroProps = NameEditing &
  PhotoEditing & {
    group: ChatGroup;
    locale: string;
    memberCount: number;
    /** Null until the presence snapshot has loaded. */
    onlineCount: number | null;
    canManage: boolean;
  };

/** Large conversation identity: photo or initial, name (inline rename for managers), type and size. */
export function DetailsHero({
  group,
  locale,
  memberCount,
  onlineCount,
  canManage,
  isEditingName,
  onStartEditName,
  photoUploading,
  onUploadPhoto,
  onRemovePhoto,
  ...rename
}: DetailsHeroProps) {
  const initial = group.name?.trim()?.[0]?.toLocaleUpperCase('tr') ?? '?';
  const isDirect = group.isGroup === false;
  const editable = canManage && !isDirect;
  const renameLabel = chatPanelText(locale, 'rename');
  return (
    <section className="chat-details-hero">
      <div className="chat-details-photo">
        {group.photoUrl ? (
          <AuthenticatedImage
            src={group.photoUrl}
            alt={group.name}
            className="h-full w-full object-cover"
            fallback={initial}
          />
        ) : (
          <span aria-hidden="true">{initial}</span>
        )}
      </div>
      {isEditingName && editable ? (
        <RenameForm locale={locale} {...rename} />
      ) : (
        <h3 className="chat-details-name">
          <span title={group.name}>{group.name}</span>
          {editable && onStartEditName && (
            <button type="button" aria-label={renameLabel} title={renameLabel} onClick={onStartEditName}>
              <EditOutlined fontSize="inherit" />
            </button>
          )}
        </h3>
      )}
      <p className="chat-details-meta">
        {chatPanelText(locale, isDirect ? 'directChat' : 'teamChannel')} ·{' '}
        {chatPanelText(locale, 'membersCount', { count: memberCount })}
        {onlineCount !== null && (
          <>
            {' '}
            ·{' '}
            <span className="chat-details-online">{chatPanelText(locale, 'onlineCount', { count: onlineCount })}</span>
          </>
        )}
      </p>
      {editable && onUploadPhoto && (
        <PhotoActions
          locale={locale}
          hasPhoto={Boolean(group.photoUrl)}
          photoUploading={photoUploading}
          onUploadPhoto={onUploadPhoto}
          onRemovePhoto={onRemovePhoto}
        />
      )}
    </section>
  );
}
