import React from 'react';

type MarkerMessage = { id: string | number; groupId: number };

/**
 * Where the "New messages" line goes when a conversation is opened: before the oldest of the
 * messages that were unread at that moment. The unread count is captured when the conversation
 * is selected (before it is marked read) and the position is frozen once its messages load, so the
 * line stays put while you read, and moves only when you open another conversation.
 */
export function useUnreadMarker<T extends MarkerMessage>({
  groupId,
  unreadCount,
  messages,
  loading,
  isOwn,
}: {
  groupId: number | null | undefined;
  unreadCount: number;
  messages: T[];
  loading: boolean;
  isOwn: (message: T) => boolean;
}): string | null {
  const pending = React.useRef<{ groupId: number; count: number } | null>(null);
  const [marker, setMarker] = React.useState<{ groupId: number; messageId: string | null } | null>(null);

  // Snapshot on selection only: later renders already see the conversation marked as read.
  React.useEffect(() => {
    pending.current = groupId ? { groupId, count: unreadCount } : null;
    setMarker(null);
  }, [groupId]); // eslint-disable-line react-hooks/exhaustive-deps -- the count is read once per selected conversation

  React.useEffect(() => {
    const snapshot = pending.current;
    if (!snapshot || snapshot.groupId !== groupId || loading || marker?.groupId === groupId) return;
    const own = messages.filter(message => message.groupId === groupId);
    if (!own.length && snapshot.count > 0) return; // wait for this conversation's messages
    let remaining = snapshot.count,
      messageId: string | null = null;
    for (let index = own.length - 1; index >= 0 && remaining > 0; index--) {
      if (isOwn(own[index])) continue;
      remaining--;
      messageId = String(own[index].id);
    }
    pending.current = null;
    setMarker({ groupId, messageId: snapshot.count > 0 ? messageId : null });
  }, [groupId, isOwn, loading, marker?.groupId, messages]);

  return marker && marker.groupId === groupId ? marker.messageId : null;
}
