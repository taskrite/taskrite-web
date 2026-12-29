export type MessageCategory = 'system' | 'support' | 'team' | 'notification' | 'alert';
export interface Message {
  id: number;
  title: string;
  content: string;
  category: MessageCategory;
  read: boolean;
  timestamp: string;
  icon?: string;
  actionUrl?: string;
  actorUserId?: number;
  actorUsername?: string;
  actorDisplayName?: string;
  actorAvatarUrl?: string;
  conversationId?: number;
  messageId?: number;
}
export type NotificationPayload = Omit<Message, 'id' | 'read' | 'category' | 'timestamp'> & {
  id?: number;
  category?: string;
  timestamp?: string;
  isRead?: boolean;
};

/** A stored message with its translated title and text, as the bell lists it. */
export type NotificationItem = Omit<Message, 'read' | 'category'> & {
  category: string;
  isRead: boolean;
};
