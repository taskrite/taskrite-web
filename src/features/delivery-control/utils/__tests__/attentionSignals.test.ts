import type { DeliveryItem } from '../../api/deliveryControlApi';
import { attentionSignals, hasSeverity, nextActionKey } from '../attentionSignals';

const task = (extra: Partial<DeliveryItem>) =>
  ({ id: 1, workType: 'Task', assignee: 'Ada', assigneeUserId: 7, dueDate: '2026-11-08', ...extra }) as DeliveryItem;

it('orders signals by urgency and gives each a tone', () => {
  const signals = attentionSignals(task({ signals: ['stale', 'blocked', 'overdue'] }));
  expect(signals.map(({ key, tone }) => [key, tone])).toEqual([
    ['overdue', 'danger'],
    ['blocked', 'warning'],
    ['stale', 'info'],
  ]);
});

it('always names at least one signal', () => {
  expect(attentionSignals(task({ signals: [], dueDate: undefined }))).toHaveLength(1);
});

it('shows no severity for gaps in the data', () => {
  expect(hasSeverity('blocked')).toBe(true);
  expect(hasSeverity('missingDue')).toBe(false);
});

describe('nextActionKey', () => {
  it('puts a missed deadline before a missing owner, and the owner before everything else', () => {
    expect(nextActionKey(task({ signals: ['overdue'], assignee: '' }))).toBe('deliveryWorkspace.next_overdue');
    expect(nextActionKey(task({ signals: ['blocked'], assignee: '' }))).toBe('deliveryWave.next.unassigned');
    expect(nextActionKey(task({ signals: ['blocked'] }))).toBe('deliveryWorkspace.next_blocked');
  });
});
