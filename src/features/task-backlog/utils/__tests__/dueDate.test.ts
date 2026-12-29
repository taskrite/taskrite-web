import { describeDueDate, dueUrgency } from '../dueDate';

const today = new Date(2026, 5, 10);

describe('dueUrgency', () => {
  it.each([
    ['2026-06-09', 'overdue'],
    ['2026-06-10', 'soon'],
    ['2026-06-12', 'soon'],
    ['2026-06-13', 'later'],
  ])('%s is %s for open work', (dueDate, expected) => {
    expect(dueUrgency(dueDate, false, today)).toBe(expected);
  });

  it('never calls finished work overdue or due soon', () => {
    expect(dueUrgency('2026-06-01', true, today)).toBe('later');
    expect(dueUrgency('2026-06-10', true, today)).toBe('later');
  });

  it('has no answer without a valid date', () => {
    expect(dueUrgency(null, false, today)).toBeNull();
    expect(dueUrgency('not a date', false, today)).toBeNull();
  });
});

it('says in words that a date is pressing', () => {
  const later = describeDueDate('2026-06-20', 'later', 'en');
  expect(describeDueDate('2026-06-20', 'overdue', 'en')).toContain(later);
  expect(describeDueDate('2026-06-20', 'overdue', 'en')).not.toBe(later);
  expect(describeDueDate('not a date', null, 'en')).toBe('—');
  expect(describeDueDate(null, null, 'en')).toBe('—');
});
