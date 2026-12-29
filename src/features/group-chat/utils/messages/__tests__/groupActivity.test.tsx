import { render, screen } from '@testing-library/react';
import { formatGroupActivity, parseGroupActivity, type GroupActivity } from '../groupActivity';
import { formatLastMessagePreview, parseEmbedMessage } from '../messageFormatting';
import { getMessageGroupingInfo } from '../messagePresentation';
import { GroupActivityNotice } from '@/features/group-chat/components/messages/GroupActivityNotice';
import type { ChatMessage } from '@/features/group-chat/types';

const activity: GroupActivity = {
  action: 'group_renamed',
  actorName: 'Ayşe',
  newName: 'Release Team',
  oldName: 'Team',
};

test('formats the activity consistently in the feed and conversation preview', () => {
  const raw = JSON.stringify({ type: 'group_activity', activity });
  expect(parseEmbedMessage(raw)).toEqual({ type: 'group_activity', activity });
  expect(formatLastMessagePreview(raw, 'en')).toBe('Ayşe renamed the group to “Release Team”.');
  render(<GroupActivityNotice activity={activity} sentAt="2026-10-19T10:00:00Z" locale="tr" />);
  expect(screen.getByText(/grubun adını “Release Team” olarak değiştirdi/)).toBeInTheDocument();
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
});

test.each([
  [{ action: 'group_photo_changed', actorName: 'Ayşe' }, 'Ayşe changed the group photo.'],
  [{ action: 'group_photo_removed', actorName: 'Ayşe' }, 'Ayşe removed the group photo.'],
  [{ action: 'member_added', actorName: 'Ayşe', memberName: 'Mehmet' }, 'Ayşe added Mehmet to the group.'],
] as Array<[GroupActivity, string]>)('formats %o', (value, expected) => {
  expect(formatGroupActivity(value, 'en')).toBe(expected);
});

test('rejects malformed activity payloads', () => {
  expect(parseGroupActivity({ action: 'member_added', actorName: 'Ayşe' })).toBeNull();
  expect(parseGroupActivity({ action: 'group_renamed', actorName: 'Ayşe' })).toBeNull();
  expect(parseGroupActivity({ action: 'unknown', actorName: 'Ayşe' })).toBeNull();
  expect(parseGroupActivity({ action: 'group_photo_removed', actorName: {} })).toBeNull();
});

test('group notices separate adjacent messages from the same sender', () => {
  const first: ChatMessage = {
    id: '1',
    groupId: 1,
    username: 'ayse',
    userId: 1,
    message: 'hello',
    sentAt: '2026-10-19T10:00:00Z',
    isRead: true,
  };
  const notice = { ...first, id: '2', message: JSON.stringify({ type: 'group_activity', activity }) };
  const last = { ...first, id: '3' };
  const options = { areSameSender: () => true, isSameCalendarDay: () => true };
  expect(getMessageGroupingInfo(first, notice, last, options)).toEqual({
    startsGroup: true,
    continuesGroup: false,
    endsGroup: true,
  });
  expect(getMessageGroupingInfo(notice, last, null, options).continuesGroup).toBe(false);
});

test('a finished group call is summarized in the feed, the preview and as a card', () => {
  const raw = JSON.stringify({
    type: 'group_activity',
    activity: {
      action: 'call_ended',
      actorName: 'Mert Tan',
      durationSeconds: 2530,
      participantCount: 5,
      sharedTaskCount: 2,
      sharedFiles: ['sprint-notlari.pdf', 42, ''],
    },
  });
  const parsed = parseEmbedMessage(raw);
  expect(parsed).toEqual({
    type: 'group_activity',
    activity: {
      action: 'call_ended',
      actorName: 'Mert Tan',
      durationSeconds: 2530,
      participantCount: 5,
      sharedTaskCount: 2,
      sharedFiles: ['sprint-notlari.pdf'],
    },
  });
  expect(formatLastMessagePreview(raw, 'tr')).toBe(
    'Görüşme bitti · 42 dk · 5 katılımcı · Paylaşılan: 2 görev, sprint-notlari.pdf',
  );
  expect(formatLastMessagePreview(raw, 'en')).toBe(
    'Call ended · 42 min · 5 participants · Shared: 2 tasks, sprint-notlari.pdf',
  );
  render(
    <GroupActivityNotice
      activity={(parsed as { activity: GroupActivity }).activity}
      sentAt="2026-10-19T10:00:00Z"
      locale="tr"
    />,
  );
  expect(screen.getByText('Görüşme bitti · 42 dk · 5 katılımcı')).toBeInTheDocument();
  expect(screen.getByText('Paylaşılan: 2 görev, sprint-notlari.pdf')).toBeInTheDocument();
});

test('call summaries without shared items or with odd values stay readable', () => {
  const short = parseGroupActivity({
    action: 'call_ended',
    actorName: 'Mert',
    durationSeconds: 45,
    participantCount: 1,
  })!;
  expect(formatGroupActivity(short, 'tr')).toBe('Görüşme bitti · 45 sn · 1 katılımcı');
  expect(formatGroupActivity(short, 'en')).toBe('Call ended · 45 s · 1 participant');
  const long = parseGroupActivity({
    action: 'call_ended',
    actorName: 'Mert',
    durationSeconds: 3900,
    participantCount: -3,
    sharedFiles: 'x',
  })!;
  expect(formatGroupActivity(long, 'tr')).toBe('Görüşme bitti · 1 sa 5 dk · 0 katılımcı');
});
