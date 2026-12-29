import { isServerEchoOf, mergeIncomingMessage, reactToIncomingMessage } from '../incomingMessage';
import { buildMessage } from './builders';

const ownership = { username: 'me', isMessageOwn: (message: { username: string }) => message.username === 'me' };
const optimistic = buildMessage({
  id: 'temp-uuid',
  username: 'me',
  clientMessageId: 'uuid',
  isTemp: true,
  deliveryStatus: 'sending',
});

describe('isServerEchoOf', () => {
  test('goes by the client id when either side has one', () => {
    expect(isServerEchoOf(optimistic, { ...optimistic, id: '5' })).toBe(true);
    expect(isServerEchoOf(optimistic, { ...optimistic, id: '5', clientMessageId: undefined })).toBe(false);
  });

  test('without client ids needs the same sender, text and time', () => {
    const local = { ...optimistic, clientMessageId: undefined };
    const echo = { ...local, id: '5', sentAt: '2026-06-10T09:00:14.000Z' };
    expect(isServerEchoOf(local, echo)).toBe(true);
    expect(isServerEchoOf(local, { ...echo, sentAt: '2026-06-10T09:00:15.000Z' })).toBe(false);
    expect(isServerEchoOf(local, { ...echo, message: 'other' })).toBe(false);
    expect(isServerEchoOf(local, { ...echo, username: 'ada' })).toBe(false);
    expect(isServerEchoOf(local, { ...echo, groupId: 11 })).toBe(false);
  });
});

describe('mergeIncomingMessage', () => {
  test('replaces the optimistic copy in place', () => {
    const last = buildMessage({ id: '2' });
    const result = mergeIncomingMessage([optimistic, last], { ...optimistic, id: '5', isTemp: undefined }, ownership);
    expect(result).toHaveLength(2);
    expect(result[0]).toMatchObject({ id: '5', clientMessageId: 'uuid', deliveryStatus: 'sent' });
    expect(result[0].isTemp).toBeUndefined();
    expect(result[1]).toBe(last);
  });

  test('updates a message that is already there and keeps it read', () => {
    const result = mergeIncomingMessage(
      [buildMessage({ id: '5', isRead: true })],
      buildMessage({ id: '5', message: 'edited' }),
      ownership,
    );
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ message: 'edited', isRead: true });
  });

  test('appends a message nobody knows yet', () => {
    const result = mergeIncomingMessage([buildMessage({ id: '1' })], buildMessage({ id: '2' }), ownership);
    expect(result.map(message => message.id)).toEqual(['1', '2']);
  });
});

describe('reactToIncomingMessage', () => {
  const context = { isOwn: false, isActive: true, readerPresent: true, wasNearBottom: true, firstDelivery: true };

  test('follows the feed for a reader at the end of the open conversation', () => {
    expect(reactToIncomingMessage(context)).toEqual({
      followsFeed: true,
      countsAsNewBelow: false,
      countsAsUnread: false,
    });
  });

  test('counts below the fold for a reader who scrolled up', () => {
    expect(reactToIncomingMessage({ ...context, wasNearBottom: false })).toEqual({
      followsFeed: false,
      countsAsNewBelow: true,
      countsAsUnread: false,
    });
  });

  test('counts as unread once when nobody is looking', () => {
    const away = { ...context, readerPresent: false };
    expect(reactToIncomingMessage(away).countsAsUnread).toBe(true);
    expect(reactToIncomingMessage({ ...away, firstDelivery: false }).countsAsUnread).toBe(false);
  });

  test('an own message always follows the feed and is never unread', () => {
    expect(reactToIncomingMessage({ ...context, isOwn: true, isActive: false, wasNearBottom: false })).toEqual({
      followsFeed: true,
      countsAsNewBelow: false,
      countsAsUnread: false,
    });
  });
});
