import type { SupportTicket } from '../../types';
import { conversionFormFor, conversionPayload } from '../taskConversion';

const ticket = {
  id: 9,
  title: 'VPN drops',
  description: 'Every hour',
  priority: 'high',
  fromDepartment: 'Finance',
  toDepartment: '',
  assignedTo: { id: 7, name: 'Ada' },
} as SupportTicket;

test('the form is prefilled from the ticket and names its source', () => {
  const form = conversionFormFor(ticket, 'en');
  expect(form).toMatchObject({ title: 'SUP-9 - VPN drops', priority: 'high', storyPoints: '', assigneeUserId: '' });
  expect(form.description).toMatch(/^Every hour\n\n---\n/);
  expect(form.description).toContain('SUP-9');
});

test('empty choices keep the server defaults and the ticket assignee', () => {
  expect(conversionPayload({ ...conversionFormFor(ticket, 'en'), title: ' T ', description: ' D ' }, ticket)).toEqual({
    title: 'T',
    description: 'D',
    priority: 'high',
    dueDate: null,
    storyPoints: null,
    assignee: 'Ada',
    assigneeId: 7,
    productColumnId: undefined,
    sprintId: undefined,
    tags: ['support-ticket', 'ticket-9'],
  });
});

test('a chosen person, column, sprint and estimate are sent as numbers', () => {
  const form = {
    ...conversionFormFor(ticket, 'en'),
    storyPoints: '5',
    assigneeUserId: '12',
    productColumnId: '3',
    sprintId: '4',
  };
  expect(conversionPayload(form, ticket)).toMatchObject({
    storyPoints: 5,
    assignee: undefined,
    assigneeId: 12,
    productColumnId: 3,
    sprintId: 4,
  });
});
