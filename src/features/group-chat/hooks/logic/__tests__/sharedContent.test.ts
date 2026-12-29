import type { CdnFile } from '../../../types';
import { connectedFiles, connectedLinks, linksIn, recentActivity, suggestedPins } from '../sharedContent';
import { buildMessage } from './builders';

const fileMessage = (id: string, fileId: number) =>
  buildMessage({
    id,
    message: JSON.stringify({
      type: 'cdn_file',
      file: { id: fileId, originalName: 'plan.txt', mimeType: 'text/plain', fileSize: 3 },
    }),
  });

test('links are listed once, with the last message that carried them, newest first', () => {
  const messages = [
    buildMessage({ id: '1', message: 'see https://a.test and https://b.test' }),
    buildMessage({ id: '2', message: 'https://a.test', sentAt: '2026-06-11T09:00:00.000Z' }),
  ];
  expect(linksIn(messages)).toHaveLength(3);
  expect(connectedLinks(messages).map(link => [link.url, link.messageId])).toEqual([
    ['https://a.test', '2'],
    ['https://b.test', '1'],
  ]);
});

test('files point at the first message that posted them, and unlisted files stay hidden', () => {
  const listed = { id: 90, originalName: 'plan.txt' } as CdnFile;
  const result = connectedFiles([listed], [fileMessage('1', 90), fileMessage('2', 90), fileMessage('3', 91)]);
  expect(result).toHaveLength(1);
  expect(result[0]).toMatchObject({ file: listed, messageId: '1', sharedBy: 'ada' });
});

test('recent activity is the last six messages, newest first', () => {
  const messages = Array.from({ length: 8 }, (_, index) => buildMessage({ id: String(index) }));
  expect(recentActivity(messages).map(message => message.id)).toEqual(['7', '6', '5', '4', '3', '2']);
});

test('suggested pins carry a link, a card or a reaction', () => {
  const messages = [
    buildMessage({ id: '1' }),
    buildMessage({ id: '2', message: 'https://a.test' }),
    fileMessage('3', 90),
    buildMessage({ id: '4', reactions: [{ emoji: 'x', count: 1, users: ['ada'], hasReacted: false }] }),
    buildMessage({ id: '5', reactions: [{ emoji: 'x', count: 0, users: [], hasReacted: false }] }),
  ];
  expect(suggestedPins(messages).map(message => message.id)).toEqual(['4', '3', '2']);
});
