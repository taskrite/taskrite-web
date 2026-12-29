import React from 'react';
import API_URLS from '@/config/apiConfig';
import type { User } from '@/context/AuthContext';
import { useI18n } from '@/context/LanguageContext';
import { useNotification } from '@/context/NotificationContext';
import { translate } from '@/i18n';
import { authFetch } from '@/lib/api/apiClient';
import { ensureApiSuccess, getApiErrorMessage } from '@/lib/api/apiErrors';
import { getSessionScopeVersion } from '@/lib/auth/sessionScope';
import { buildBase64UploadPayload } from '@/lib/files/base64Upload';
import { createClientMessageId } from '../utils/chatUserUtils';
import type { CdnFile } from '../types';
import { createOptimisticMessage } from './logic/outgoingMessage';
import type { ConversationStore } from './useConversationStore';
import type { FeedScroll } from './useFeedScroll';
import type { MessageIdentity } from './useMessageIdentity';
import type { MessageSending } from './useMessageSending';
import type { MessageStore } from './useMessageStore';

const MEGABYTE = 1024 * 1024;
const MAX_FILE_MB = 10;

type AttachmentUploadOptions = {
  productId: number | undefined;
  sender: { user: User | null; username: string };
  conversations: Pick<ConversationStore, 'selectedGroup' | 'activeConversationIdRef'>;
  store: MessageStore;
  dedupeMessages: MessageIdentity['dedupeMessages'];
  scrollToEndAfterRender: FeedScroll['scrollToEndAfterRender'];
  publish: MessageSending['publish'];
  addSharedFile: (file: CdnFile) => void;
};

const fileMessageText = ({ id, originalName, mimeType, fileSize }: CdnFile) =>
  JSON.stringify({ type: 'cdn_file', file: { id, originalName, mimeType, fileSize } });

/** Uploads a file into the open conversation and posts it as a message. One file at a time. */
export function useAttachmentUpload({
  productId,
  sender,
  conversations: { selectedGroup, activeConversationIdRef },
  store: { selectedIdentity, updateMessages },
  dedupeMessages,
  scrollToEndAfterRender,
  publish,
  addSharedFile,
}: AttachmentUploadOptions) {
  const { addNotification } = useNotification();
  const { locale } = useI18n();
  const [uploading, setUploading] = React.useState(false);
  const [fileName, setFileName] = React.useState('');
  const uploadingRef = React.useRef(false);
  const inputRef = React.useRef<HTMLInputElement>(null);

  const upload = async (file: File) => {
    if (!selectedGroup || !selectedIdentity || !productId || uploadingRef.current) return;
    if (file.size > MAX_FILE_MB * MEGABYTE) {
      const size = (file.size / MEGABYTE).toFixed(1);
      addNotification(translate(locale, 'common.fileTooLarge', { size, max: MAX_FILE_MB }), 'error');
      return;
    }
    const groupId = selectedGroup.id;
    const isStillOpen = () => activeConversationIdRef.current === groupId;
    const clientMessageId = createClientMessageId();
    const session = getSessionScopeVersion();
    uploadingRef.current = true;
    setUploading(true);
    setFileName(file.name);
    try {
      const payload = await buildBase64UploadPayload(file);
      if (session !== getSessionScopeVersion()) return;
      const response = await authFetch(API_URLS.cdnUploadBase64(productId, 'chat', groupId), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      await ensureApiSuccess(response, 'message.send');
      const uploaded: CdnFile = await response.json();
      if (session !== getSessionScopeVersion()) return;
      if (isStillOpen()) addSharedFile(uploaded);
      const pending = createOptimisticMessage({
        idPrefix: 'temp-file',
        clientMessageId,
        groupId,
        sender,
        text: fileMessageText(uploaded),
      });
      updateMessages(selectedIdentity, current => dedupeMessages([...current, pending]));
      if (isStillOpen()) scrollToEndAfterRender();
      if (await publish(selectedIdentity, pending))
        addNotification(translate(locale, 'chatConversation.sent'), 'success');
    } catch (error) {
      addNotification(getApiErrorMessage(error, { locale, operation: 'message.send' }), 'error');
    } finally {
      uploadingRef.current = false;
      setUploading(false);
      setFileName('');
      // Choosing the same file again must fire a change event.
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return { uploading, fileName, inputRef, upload };
}
