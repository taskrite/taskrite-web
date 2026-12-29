import { useCallback, useEffect, useState } from 'react';
import API_URLS from '@/config/apiConfig';
import { useI18n } from '@/context/LanguageContext';
import { useNotification } from '@/context/NotificationContext';
import { translate } from '@/i18n';
import { authDelete, authFetch, authPost } from '@/lib/api/apiClient';
import { ensureApiSuccess, getApiErrorMessage, logApiFailure } from '@/lib/api/apiErrors';
import { buildBase64UploadPayload } from '@/lib/files/base64Upload';
import type { GroupInfoTab } from '../components/details/GroupInfoAside';
import type { CdnFile, ChatGroup } from '../types';

const MAX_PHOTO_MB = 5;

/** Visibility, tab and name editing of the conversation details panel. */
export function useGroupDetailsPanel(selectedGroupId: number | null) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<GroupInfoTab>('overview');
  const [editingName, setEditingName] = useState(false);
  const [editedName, setEditedName] = useState('');

  useEffect(() => setTab('overview'), [selectedGroupId]);

  const show = useCallback((nextTab?: GroupInfoTab) => {
    if (nextTab) setTab(nextTab);
    setOpen(true);
  }, []);
  const hide = useCallback(() => setOpen(false), []);
  const toggle = useCallback(() => setOpen(current => !current), []);

  const startEditingName = (currentName: string) => {
    setEditingName(true);
    setEditedName(currentName);
  };
  const cancelEditingName = () => {
    setEditingName(false);
    setEditedName('');
  };

  return {
    open,
    tab,
    setTab,
    show,
    hide,
    toggle,
    editingName,
    editedName,
    setEditedName,
    setEditingName,
    startEditingName,
    cancelEditingName,
  };
}

type GroupProfileOptions = {
  productId: number | undefined;
  selectedGroup: ChatGroup | null;
  patchConversation: (id: number, patch: Partial<ChatGroup>) => void;
  addSharedFile: (file: CdnFile) => void;
  /** The group no longer exists for anyone. */
  onDeleted: (groupId: number) => void;
};

const conversationUrl = (groupId: number) => `${API_URLS.baseurl}/api/chat/conversations/${groupId}`;

/** Changes to the selected group itself: name, photo, description, and deleting it. */
export function useGroupProfile({
  productId,
  selectedGroup,
  patchConversation,
  addSharedFile,
  onDeleted,
}: GroupProfileOptions) {
  const { addNotification } = useNotification();
  const { locale } = useI18n();
  const [photoUploading, setPhotoUploading] = useState(false);
  const notifyFailure = (error: unknown) =>
    addNotification(getApiErrorMessage(error, { locale, operation: 'message.send' }), 'error');

  /** Resolves true when the server took the new name. */
  const rename = async (nextName: string): Promise<boolean> => {
    const name = nextName.trim();
    if (!selectedGroup || !name) return false;
    try {
      const response = await authPost(API_URLS.chatUpdateGroupName, { groupId: selectedGroup.id, name });
      await ensureApiSuccess(response, 'message.send');
      patchConversation(selectedGroup.id, { name });
      return true;
    } catch (error) {
      logApiFailure('Error updating group name:', error);
      return false;
    }
  };

  /** Shows the photo at once and puts the previous one back when the server refuses it. */
  const setPhoto = async (photoUrl: string | null) => {
    if (!selectedGroup?.isGroup) return;
    const { id: groupId, photoUrl: previousPhotoUrl } = selectedGroup;
    patchConversation(groupId, { photoUrl: photoUrl || undefined });
    try {
      const response = await authPost(API_URLS.chatUpdateGroupPhoto, { groupId, photoUrl });
      await ensureApiSuccess(response, 'message.send');
    } catch (error) {
      patchConversation(groupId, { photoUrl: previousPhotoUrl || undefined });
      logApiFailure('Error updating group photo:', error);
      notifyFailure(error);
    }
  };

  const uploadPhoto = async (file: File) => {
    if (!selectedGroup?.isGroup || !productId) return;
    if (!file.type.startsWith('image/')) {
      addNotification(translate(locale, 'ui.groupChatPage.photoMustBeImage'), 'warning');
      return;
    }
    if (file.size > MAX_PHOTO_MB * 1024 * 1024) {
      addNotification(translate(locale, 'ui.groupChatPage.photoTooLarge', { max: MAX_PHOTO_MB }), 'warning');
      return;
    }
    setPhotoUploading(true);
    try {
      const payload = await buildBase64UploadPayload(file);
      const response = await authFetch(API_URLS.cdnUploadBase64(productId, 'chat', selectedGroup.id), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      await ensureApiSuccess(response, 'message.send');
      const uploaded: CdnFile = await response.json();
      addSharedFile(uploaded);
      await setPhoto(API_URLS.cdnFileServe(Number(uploaded.id)));
      addNotification(translate(locale, 'ui.groupChatPage.photoUpdated'), 'success');
    } catch (error) {
      logApiFailure('Error uploading group photo:', error);
      notifyFailure(error);
    } finally {
      setPhotoUploading(false);
    }
  };

  /** Resolves true when the description was saved. */
  const saveDescription = async (text: string): Promise<boolean> => {
    if (!selectedGroup) return false;
    try {
      const response = await authPost(`${conversationUrl(selectedGroup.id)}/description`, { description: text });
      await ensureApiSuccess(response, 'message.send');
      const saved = (await response.json().catch(() => null)) as { description?: string | null } | null;
      patchConversation(selectedGroup.id, { description: saved?.description ?? (text || null) });
      addNotification(translate(locale, 'chatPanels.aboutSaved'), 'success');
      return true;
    } catch (error) {
      notifyFailure(error);
      return false;
    }
  };

  /** Resolves true when the group was deleted. */
  const deleteGroup = async (): Promise<boolean> => {
    if (!selectedGroup) return false;
    try {
      const response = await authDelete(conversationUrl(selectedGroup.id));
      await ensureApiSuccess(response, 'message.send');
      onDeleted(selectedGroup.id);
      addNotification(translate(locale, 'chatPanels.groupDeleted'), 'success');
      return true;
    } catch (error) {
      notifyFailure(error);
      return false;
    }
  };

  return { photoUploading, rename, uploadPhoto, removePhoto: () => setPhoto(null), saveDescription, deleteGroup };
}

export type GroupDetailsPanel = ReturnType<typeof useGroupDetailsPanel>;
export type GroupProfile = ReturnType<typeof useGroupProfile>;
