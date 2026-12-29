import {
  assigneeLabel,
  formatTaskDueDate,
  priorityLabel,
  ticketStatusLabel,
  ticketStatusTone,
  workflowDisplayLabel,
  workflowTone,
} from '../workItemDisplay';

const now = new Date('2026-05-10T12:00:00Z');

test.each([
  ['2026-05-08T12:00:00Z', /2/],
  ['2026-05-10T18:00:00Z', /^Today$/],
  ['2026-05-11T18:00:00Z', /^Tomorrow$/],
  ['2026-05-15T18:00:00Z', /5/],
])('due date %s is worded relative to now', (dueDate, expected) => {
  expect(formatTaskDueDate(dueDate, 'en', now)).toMatch(expected);
});

test('column names are kept as they are; slugs get their readable label', () => {
  expect(workflowDisplayLabel({ statusColumn: 'Code review', statusText: 'todo' }, 'en')).toBe('Code review');
  expect(workflowDisplayLabel({ statusColumn: '', statusText: 'in-progress' }, 'en')).not.toBe('in-progress');
  expect(workflowDisplayLabel({}, 'en')).toBe('');
});

test('the placeholder for no assignee follows the language; names stay as they are', () => {
  expect(assigneeLabel('Unassigned', 'tr')).toBe('Atanmamış');
  expect(assigneeLabel('Unassigned', 'en')).toBe('Unassigned');
  expect(assigneeLabel('Ada Lovelace', 'tr')).toBe('Ada Lovelace');
});

test('workflow colours are guessed from Turkish and English names', () => {
  expect(['Tamamlandı', 'In review', 'Yapılıyor', 'Backlog'].map(workflowTone)).toEqual([
    'success',
    'warning',
    'info',
    'neutral',
  ]);
});

test('unknown priorities and ticket statuses are shown as the server sent them', () => {
  expect(priorityLabel('en', 'high', 'task')).toBe('High');
  expect(priorityLabel('en', 'p0', 'ticket')).toBe('p0');
  expect(ticketStatusLabel('waiting-vendor', 'en')).toBe('waiting-vendor');
  expect(ticketStatusTone('waiting-vendor')).toBe('neutral');
  expect(ticketStatusTone('completed')).toBe('success');
});
