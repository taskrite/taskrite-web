import type { ChatGroup, ChatMessage, ChatUserSummary } from '../../../types';

export const buildMessage = (overrides: Partial<ChatMessage> = {}): ChatMessage => ({
  id: '1',
  groupId: 10,
  username: 'ada',
  message: 'hello',
  sentAt: '2026-06-10T09:00:00.000Z',
  isRead: false,
  ...overrides,
});

export const buildPerson = (username: string, overrides: Partial<ChatUserSummary> = {}): ChatUserSummary => ({
  id: 1,
  userId: 1,
  username,
  ...overrides,
});

export const buildGroup = (id: number, overrides: Partial<ChatGroup> = {}): ChatGroup =>
  ({ id, name: `Group ${id}`, isGroup: true, ...overrides }) as ChatGroup;
