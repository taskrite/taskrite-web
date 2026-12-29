import { normalizeSearchResults, searchHighlightParts } from '../searchResults';

it.each([
  ['İSTANBUL iş', 'istanbul', 'tr', 'İSTANBUL'],
  ['IŞIK tasarımı', 'ışık', 'tr', 'IŞIK'],
  ['Update Billing UI', 'bill', 'en', 'Bill'],
  ['📌 Billing billing', 'BILL', 'en', 'Billbill'],
])('highlights %s with the original character spans', (title, query, locale, matched) => {
  const parts = searchHighlightParts(title, query, locale);
  expect(parts.map(part => part.text).join('')).toBe(title);
  expect(
    parts
      .filter(part => part.match)
      .map(part => part.text)
      .join(''),
  ).toBe(matched);
});

it('preserves literal markup and handles case-fold expansions without corrupting text', () => {
  const title = '<img src=x onerror=alert(1)> İ issue';
  const parts = searchHighlightParts(title, 'i', 'en');
  expect(parts.map(part => part.text).join('')).toBe(title);
  expect(parts.filter(part => part.match).some(part => part.text === 'İ')).toBe(true);
});

it('normalizes casing, validates identifiers, deduplicates and only displays supplied metadata', () => {
  const results = normalizeSearchResults(
    'task',
    {
      items: [
        { Id: 42, Title: 'Billing UI', SprintName: 'Sprint 1', Status: 'review' },
        { id: 42, title: 'Billing duplicate' },
        { id: 'bad', title: 'Billing broken' },
        { id: 0, title: 'Billing invalid' },
      ],
    },
    'bill',
    'en',
  );
  expect(results).toHaveLength(1);
  expect(results[0]).toMatchObject({
    id: 42,
    context: 'Sprint 1',
    status: 'review',
    priority: '',
    url: '/crm/task-management?taskId=42',
  });
});

it('keeps the per-source result limits and supports personal Todo deadlines', () => {
  expect(
    normalizeSearchResults(
      'task',
      Array.from({ length: 15 }, (_, id) => ({ id: id + 1, title: 'Match' })),
      'match',
      'en',
    ),
  ).toHaveLength(8);
  expect(
    normalizeSearchResults(
      'todo',
      [{ id: 4, title: 'Review', status: 'done', dueDate: '2026-11-10' }],
      'review',
      'en',
    )[0],
  ).toMatchObject({ status: 'done', dueDate: '2026-11-10', url: '/crm/todos?todoId=4' });
});

test('search shows the same record keys as the rest of the app', () => {
  const { searchRecordKey } = jest.requireActual('../searchResults') as typeof import('../searchResults');
  expect(searchRecordKey('task', 25)).toMatch(/^[A-Z][A-Z0-9]*-25$/);
  expect(searchRecordKey('task', 25)).not.toBe('TASK-25');
  expect(searchRecordKey('ticket', 11)).toBe('SUP-11');
  expect(searchRecordKey('todo', 7)).toBeNull();
});

describe('searchPreviewText', () => {
  const { searchPreviewText } = jest.requireActual('../searchResults') as typeof import('../searchResults');
  it('shows Markdown descriptions as readable text', () => {
    expect(searchPreviewText('## Başlık\n**Kalın** ve _italik_ `kod` [bağlantı](https://x.test)\n- madde')).toBe(
      'Başlık Kalın ve italik kod bağlantı madde',
    );
  });
  it('strips editor HTML and keeps snake_case words intact', () => {
    expect(searchPreviewText('<p>user_id &amp; <strong>alan</strong></p>')).toBe('user_id & alan');
  });
  it('truncates long previews with an ellipsis', () => {
    expect(searchPreviewText('a'.repeat(200), 10)).toBe(`${'a'.repeat(9)}…`);
  });
});
