import { formatTaskCardDueDate } from '../taskDisplay';

test('a due date is a calendar day and is formatted without converting it to another time zone', () => {
  const format = jest.spyOn(Date.prototype, 'toLocaleDateString');
  expect(formatTaskCardDueDate('2026-06-20', '2026-06-10', 'en').label).toBe('Jun 20');
  expect(formatTaskCardDueDate('2026-06-20', '2026-06-10', 'tr').label).toBe('20 Haz');
  format.mock.calls.forEach(([, options]) => expect(options).not.toHaveProperty('timeZone'));
  format.mockRestore();
});
