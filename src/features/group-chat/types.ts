export interface ChatGroup {
  id: number;
  name: string;
  /** Group conversations: the "About" text. */
  description?: string | null;
  photoUrl?: string;
  users?: {
    id: number;
    userId?: number;
    username: string;
    name?: string;
    surname?: string;
    avatarUrl?: string;
    profileImageUrl?: string;
  }[];
  isGroup?: boolean;
  createdBy?: number;
  createdAt?: string;
  lastMessage?: string;
  lastMessageSentAt?: string;
  lastMessageUsername?: string;
  unreadCount?: number;
  isPinned?: boolean;
  pinOrder?: number | null;
  hasMention?: boolean;
  /** The current user muted this conversation: unread still counts, but no alerts. */
  isMuted?: boolean;
  memberCount?: number;
  onlineCount?: number;
}

export type ChatUserSummary = {
  id: number;
  userId?: number;
  username: string;
  name?: string;
  surname?: string;
  avatarUrl?: string;
};

export interface MessageReaction {
  emoji: string;
  count: number;
  users: string[];
  hasReacted: boolean;
}

export interface ChatMessage {
  id: string;
  groupId: number;
  clientMessageId?: string;
  userId?: number;
  username: string;
  name?: string;
  surname?: string;
  avatarUrl?: string;
  profileImageUrl?: string;
  message: string;
  sentAt: string;
  isRead: boolean;
  /** Own messages: how many other people have read it (from the server; absent on live updates). */
  readCount?: number;
  /** A thread reply that was not also sent to the conversation: shown only in its thread. */
  threadOnly?: boolean;
  deliveryStatus?: 'sending' | 'sent' | 'failed';
  /** Shown before the server confirmed it; replaced by the saved message. */
  isTemp?: boolean;
  replyToMessageId?: number;
  replyToMessage?: string;
  replyToUsername?: string;
  replyToName?: string;
  replyToSurname?: string;
  replyToAvatarUrl?: string;
  replyToProfileImageUrl?: string;
  reactions?: MessageReaction[];
  /** Set when the author edited the message. */
  editedAt?: string;
  /** Set when the author deleted the message; the text is then empty. */
  deletedAt?: string;
}

export interface RawChatMessage {
  id?: string | number;
  Id?: string | number;
  groupId?: number | string;
  GroupId?: number | string;
  clientMessageId?: string | null;
  ClientMessageId?: string | null;
  userId?: number | string;
  UserId?: number | string;
  username?: string;
  Username?: string;
  name?: string;
  Name?: string;
  surname?: string;
  Surname?: string;
  avatarUrl?: string | null;
  AvatarUrl?: string | null;
  profileImageUrl?: string | null;
  ProfileImageUrl?: string | null;
  message?: string;
  Message?: string;
  sentAt?: string;
  SentAt?: string;
  isRead?: boolean;
  IsRead?: boolean;
  readCount?: number;
  threadOnly?: boolean;
  replyToMessageId?: number | string | null;
  ReplyToMessageId?: number | string | null;
  replyToMessage?: string | null;
  ReplyToMessage?: string | null;
  replyToUsername?: string | null;
  ReplyToUsername?: string | null;
  replyToName?: string | null;
  ReplyToName?: string | null;
  replyToSurname?: string | null;
  ReplyToSurname?: string | null;
  replyToAvatarUrl?: string | null;
  ReplyToAvatarUrl?: string | null;
  replyToProfileImageUrl?: string | null;
  ReplyToProfileImageUrl?: string | null;
  reactions?: unknown[];
  Reactions?: unknown[];
  editedAt?: string | null;
  EditedAt?: string | null;
  deletedAt?: string | null;
  DeletedAt?: string | null;
  deliveryStatus?: 'sending' | 'sent' | 'failed';
  isTemp?: boolean;
}

export interface ChatMessagesPageResponse {
  items?: RawChatMessage[];
  hasMore?: boolean;
  oldestMessageId?: number | null;
  newestMessageId?: number | null;
  pageSize?: number;
}

export interface Task {
  taskId: number;
  title: string;
  priority: string;
  dueDate: string | null;
  assignedTo: string;
  statusColumn: string;
  statusText: string;
}

export interface SupportTicket {
  id: number;
  title: string;
  description: string;
  status: string;
  priority: string;
  fromDepartment: string;
  toDepartment: string;
  createdBy: string;
  assignedTo: string;
  createdAt: string;
  updatedAt: string;
}

export interface SharedConversationTask extends Task {
  sharedAt: string;
  sharedByUsername?: string;
  sharedByName?: string;
  sharedMessageId?: number;
}

export interface SharedConversationTicket extends SupportTicket {
  sharedAt: string;
  sharedByUsername?: string;
  sharedByName?: string;
  sharedMessageId?: number;
}

export interface ConversationSharedItemsResponse {
  tasks: SharedConversationTask[];
  tickets: SharedConversationTicket[];
}

export type ParsedEmbedMessage =
  | { type: 'group_activity'; activity: import('./utils/messages/groupActivity').GroupActivity }
  | { type: 'task'; task: Task }
  | { type: 'support_ticket'; ticket: SupportTicket }
  | { type: 'cdn_file'; file: { id: number; originalName: string; mimeType: string; fileSize?: number } }
  | { type: 'code'; code: { language: string; title?: string; content: string } }
  | {
      type: 'gif';
      gif: {
        provider: string;
        gifId: string;
        previewUrl: string;
        mediaUrl: string;
        width?: number;
        height?: number;
        alt?: string;
      };
    }
  | { type: 'poll'; poll: unknown }
  | null;

export interface CdnFile {
  id: number;
  originalName: string;
  mimeType: string;
  fileSize: number;
  uploadDate: string;
  uploaderName: string;
  uploadedBy: number;
  module: string;
  entityId: number | null;
  url: string;
}
