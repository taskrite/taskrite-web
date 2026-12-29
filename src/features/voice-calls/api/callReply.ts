import API_URLS from '@/config/apiConfig';
import { authFetch } from '@/lib/api/apiClient';
import { createClientMessageId } from '@/features/group-chat/utils/chatUserUtils';

/** Sends a short text to the call's conversation through the normal chat endpoint. */
export async function sendCallReply(groupId: number, message: string) {
  const text = message.trim();
  if (!text) return;
  const response = await authFetch(API_URLS.chatSendMessage, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ groupId, message: text.slice(0, 4000), clientMessageId: createClientMessageId() }),
  });
  if (!response.ok) throw new Error('Chat send failed');
}
