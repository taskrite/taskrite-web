import { notificationCopy } from '../notificationCopy';
import { registerProductKeys } from '@/lib/format/productKeys';
import { applyChatMessageChange, canChangeChatMessage } from '@/features/group-chat/hooks/useChatMessageLifecycle';
import type { ChatMessage } from '@/features/group-chat/types';
import { getNotificationPreferences, setNotificationPreference } from '../notificationPreferences';

describe('assignment notifications name their task', () => {
  beforeAll(() => registerProductKeys([{ id: 3, name: 'Acme Mobil' }], 3));

  it('uses the task key and title the server sends', () => {
    const copy = notificationCopy(
      {
        icon: 'task-assigned',
        title: 'Task assigned to you',
        content: 'Login fix',
        actionUrl: '/crm/products/3/tasks/42',
      },
      'tr',
    );
    expect(copy.content).toMatch(/-42 · Login fix görevi size atandı\.$/);
  });

  it('keeps the generic body for notifications created before titles were sent', () => {
    const copy = notificationCopy(
      {
        icon: 'task-unassigned',
        title: 'x',
        content: 'Your task assignment has changed.',
        actionUrl: '/crm/products/3/tasks/42',
      },
      'en',
    );
    expect(copy.content).toBe('This task is no longer assigned to you.');
  });
});

describe('chat message edit and delete', () => {
  const base = (overrides: Partial<ChatMessage>): ChatMessage => ({
    id: '10',
    groupId: 5,
    username: 'me',
    message: 'Hello',
    sentAt: '2026-11-29T10:00:00',
    isRead: false,
    ...overrides,
  });

  it('only offers changes for own, saved, plain text messages that are not deleted', () => {
    expect(canChangeChatMessage(base({}), true)).toBe(true);
    expect(canChangeChatMessage(base({}), false)).toBe(false);
    expect(canChangeChatMessage(base({ id: 'temp-1' }), true)).toBe(false);
    expect(canChangeChatMessage(base({ deletedAt: '2026-11-29T10:05:00' }), true)).toBe(false);
  });

  it('applies an edit and blanks a deleted message and the replies quoting it', () => {
    const messages = [
      base({ reactions: [{ emoji: '👍', count: 1, users: ['a'], hasReacted: false } as never] }),
      base({ id: '11', replyToMessageId: 10, replyToMessage: 'Hello' }),
    ];
    const edited = applyChatMessageChange(messages, {
      id: '10',
      groupId: 5,
      message: 'Hello there',
      editedAt: '2026-11-29T10:01:00',
    });
    expect(edited[0]).toMatchObject({ message: 'Hello there', editedAt: '2026-11-29T10:01:00' });
    expect(edited[1].replyToMessage).toBe('Hello there');
    const deleted = applyChatMessageChange(edited, {
      id: '10',
      groupId: 5,
      message: '',
      deletedAt: '2026-11-29T10:02:00',
    });
    expect(deleted[0]).toMatchObject({ message: '', deletedAt: '2026-11-29T10:02:00', reactions: [] });
    expect(deleted[1].replyToMessage).toBe('');
  });

  it('returns the same array when nothing matches', () => {
    const messages = [base({})];
    expect(applyChatMessageChange(messages, { id: '99', groupId: 5, message: 'x' })).toBe(messages);
  });
});

describe('notification preferences', () => {
  afterEach(() => localStorage.clear());

  it('defaults to all channels and persists a change', () => {
    expect(getNotificationPreferences()).toEqual({ inApp: true, desktop: true, chatPreviews: true });
    setNotificationPreference('chatPreviews', false);
    expect(getNotificationPreferences()).toEqual({ inApp: true, desktop: true, chatPreviews: false });
  });

  it('ignores malformed stored values', () => {
    localStorage.setItem('taskrite.notificationPreferences', '{not json');
    expect(getNotificationPreferences().inApp).toBe(true);
  });
});
