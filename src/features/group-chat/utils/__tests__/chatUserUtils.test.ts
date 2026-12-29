import {
  areMessagesFromSameSender,
  buildChatDisplayName,
  isMessageFromCurrentUser,
  normalizeChatUser,
  normalizeCompareText,
  normalizeCompareUser,
} from '../chatUserUtils';

describe('chatUserUtils', () => {
  it('normalizes text and user comparisons consistently', () => {
    expect(normalizeCompareText('  Hello\n   World  ')).toBe('hello world');
    expect(normalizeCompareUser('Ozlem')).toBe(normalizeCompareUser('\u00d6zlem'));
  });

  it('builds display names with a fallback', () => {
    expect(buildChatDisplayName('Ada', 'Lovelace', 'ada')).toBe('Ada Lovelace');
    expect(buildChatDisplayName(null, null, 'ada')).toBe('ada');
  });

  it('normalizes mixed casing user payloads', () => {
    expect(normalizeChatUser({ Id: 7, Username: 'ada', Name: 'Ada', Surname: 'Lovelace' }, () => 'avatar.png')).toEqual(
      {
        id: 7,
        userId: 7,
        username: 'ada',
        name: 'Ada',
        surname: 'Lovelace',
        avatarUrl: 'avatar.png',
      },
    );
  });

  it('detects current user messages by id, username, or display name', () => {
    const currentUser = { userId: 42, username: 'ada', name: 'Ada Lovelace' };

    expect(isMessageFromCurrentUser({ userId: 42, username: 'someone' }, currentUser)).toBe(true);
    expect(isMessageFromCurrentUser({ username: 'ada' }, currentUser)).toBe(true);
    expect(isMessageFromCurrentUser({ username: 'Ada Lovelace' }, currentUser)).toBe(true);
    expect(isMessageFromCurrentUser({ userId: 7, username: 'grace' }, currentUser)).toBe(false);
  });

  it('detects sender equality using ids, current user, usernames, or names', () => {
    const currentUser = { userId: 42, username: 'ada', name: 'Ada' };

    expect(areMessagesFromSameSender({ userId: 7 }, { userId: 7 }, currentUser)).toBe(true);
    expect(areMessagesFromSameSender({ username: 'ada' }, { userId: 42 }, currentUser)).toBe(true);
    expect(areMessagesFromSameSender({ username: 'Grace' }, { username: 'grace' }, currentUser)).toBe(true);
    expect(
      areMessagesFromSameSender({ name: 'Grace', surname: 'Hopper' }, { username: 'Grace Hopper' }, currentUser),
    ).toBe(true);
  });
});
