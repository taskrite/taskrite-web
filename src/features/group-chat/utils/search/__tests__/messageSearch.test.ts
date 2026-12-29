import { highlightParts, searchConversationMessages, snippetAround } from '../messageSearch';
import type { ChatMessage } from '@/features/group-chat/types';

const message = (id: string, username: string, body: string, extra: Partial<ChatMessage> = {}): ChatMessage => ({
  id,
  groupId: 1,
  username,
  message: body,
  sentAt: `2026-11-2${id}T10:00:00`,
  isRead: true,
  ...extra,
});

const messages = [
  message('1', 'ayse', 'Ödeme akışını yarın gözden geçirelim'),
  message(
    '2',
    'mert',
    JSON.stringify({
      type: 'cdn_file',
      file: { id: 9, originalName: 'odeme-raporu.pdf', mimeType: 'application/pdf', fileSize: 10 },
    }),
  ),
  message(
    '3',
    'ayse',
    JSON.stringify({
      type: 'task',
      task: {
        taskId: 3,
        title: 'Ödeme webhook imzası',
        priority: 'High',
        dueDate: null,
        assignedTo: '',
        statusColumn: '',
        statusText: '',
      },
    }),
  ),
  message('4', 'deniz', 'Doküman burada https://example.test/odeme'),
  message(
    '5',
    'ayse',
    JSON.stringify({ type: 'gif', gif: { provider: 'x', gifId: '1', previewUrl: '', mediaUrl: '' } }),
  ),
  message('6', 'ayse', 'ödeme taslağı', { deliveryStatus: 'sending' }),
];

test('matches text, shared file names and task titles, newest first, with or without Turkish letters', () => {
  const hits = searchConversationMessages(messages, 'ÖDEME');
  expect(hits.map(hit => [hit.message.id, hit.kind])).toEqual([
    ['4', 'link'],
    ['3', 'task'],
    ['2', 'file'],
    ['1', 'text'],
  ]);
  expect(searchConversationMessages(messages, 'odeme').map(hit => hit.message.id)).toEqual(['4', '3', '2', '1']);
  expect(highlightParts('Ödeme raporu', 'odeme')).toEqual([
    { text: 'Ödeme', match: true },
    { text: ' raporu', match: false },
  ]);
});

test('type and sender filters narrow results and work without a query', () => {
  expect(searchConversationMessages(messages, '', { kind: 'files' }).map(hit => hit.message.id)).toEqual(['2']);
  expect(searchConversationMessages(messages, 'ödeme', { kind: 'work' }).map(hit => hit.message.id)).toEqual(['3']);
  expect(searchConversationMessages(messages, '', { kind: 'links' }).map(hit => hit.message.id)).toEqual(['4']);
  expect(searchConversationMessages(messages, 'ödeme', { senderUsername: 'AYSE' }).map(hit => hit.message.id)).toEqual([
    '3',
    '1',
  ]);
  expect(searchConversationMessages(messages, '')).toEqual([]);
});

test('highlights every match and centres long snippets on the first one', () => {
  expect(highlightParts('Ödeme ve ödeme', 'ödeme')).toEqual([
    { text: 'Ödeme', match: true },
    { text: ' ve ', match: false },
    { text: 'ödeme', match: true },
  ]);
  const long = `${'a '.repeat(80)}ödeme${' b'.repeat(80)}`;
  const snippet = snippetAround(long, 'ödeme', 20);
  expect(snippet.startsWith('…')).toBe(true);
  expect(snippet.endsWith('…')).toBe(true);
  expect(snippet).toContain('ödeme');
});

test('reference-only task and request embeds are found by the title from the shared items list', () => {
  const referenced = [
    message('7', 'mert', JSON.stringify({ Type: 'task', Task: { taskId: 13, referenceOnly: true } })),
    message('8', 'mert', JSON.stringify({ type: 'support_ticket', ticket: { id: 4, referenceOnly: true } })),
  ];
  const titles = new Map([
    ['7', 'Sepet özeti vergi hatası'],
    ['8', 'Onboarding e-postası yazım hatası'],
  ]);
  expect(searchConversationMessages(referenced, 'sepet', { titles }).map(hit => [hit.message.id, hit.kind])).toEqual([
    ['7', 'task'],
  ]);
  expect(searchConversationMessages(referenced, 'onboarding', { titles }).map(hit => hit.kind)).toEqual(['ticket']);
  expect(searchConversationMessages(referenced, 'sepet')).toEqual([]);
  expect(searchConversationMessages(referenced, '', { kind: 'work' })).toHaveLength(2);
});
