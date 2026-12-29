import type { DeliveryItem } from '../../api/deliveryControlApi';
import { isSameItem, isUnassigned, priorityLabel, statusLabel, statusTone, workItemDrawerSearch } from '../workItem';

const task = { id: 4, workType: 'Task' } as DeliveryItem;
const ticket = { id: 4, workType: 'Ticket' } as DeliveryItem;

it('tells a task from a ticket with the same id', () => {
  expect(isSameItem(task, { ...task })).toBe(true);
  expect(isSameItem(task, ticket)).toBe(false);
  expect(isSameItem(task, null)).toBe(false);
});

it.each(['', ' ', 'Unassigned', '-', '0'])('treats the assignee %p as missing', assignee => {
  expect(isUnassigned({ ...task, assignee })).toBe(true);
  expect(isUnassigned({ ...task, assignee: 'Ada' })).toBe(false);
});

it('matches statuses regardless of case and separator', () => {
  expect(statusTone('In_Progress')).toBe('info');
  expect(statusTone('Done')).toBe('success');
  expect(statusTone('closed')).toBe('neutral');
  expect(statusTone('on-hold')).toBe('warning');
  expect(statusTone(undefined)).toBe('neutral');
  expect(statusLabel('in_progress', 'en')).toBe(statusLabel('In-Progress', 'en'));
});

it('shows custom values as they are and missing ones as a dash', () => {
  expect(statusLabel('Waiting for legal', 'en')).toBe('Waiting for legal');
  expect(statusLabel('', 'en')).toBe('—');
  expect(priorityLabel('someday', 'en')).toBe('someday');
  expect(priorityLabel(undefined, 'en')).toBe('—');
});

describe('workItemDrawerSearch', () => {
  it('replaces the drawer of the other type and keeps unrelated parameters', () => {
    expect(workItemDrawerSearch('?x=1&ticketId=9&ticketDrawer=1&deliveryAction=comment', 10, task, false)).toBe(
      '?x=1&productId=10&taskId=4&taskDrawer=1',
    );
  });

  it('asks the drawer to start a comment', () => {
    expect(workItemDrawerSearch('?taskId=1&taskDrawer=1', 10, ticket, true)).toBe(
      '?productId=10&deliveryAction=comment&ticketId=4&ticketDrawer=1',
    );
  });
});
