import type { SupportTicket } from '../../types';
import { rowsToCsv, ticketExportFileName, ticketExportRows } from '../ticketExport';

const ticket: SupportTicket = {
  id: 42,
  title: 'Say "hi"',
  description: 'd'.repeat(250),
  status: 'open',
  priority: 'high',
  fromDepartment: 'Sales',
  toDepartment: 'IT',
  createdBy: { id: 1, name: 'Deniz', department: 'Sales' },
  createdAt: 'created',
  updatedAt: 'updated',
  responses: [],
  attachments: [],
  responseCount: 3,
};

test('exports one row per ticket with translated columns and placeholders', () => {
  const [row] = ticketExportRows([ticket], key => key.replace('supportTickets.export.', ''));
  expect(row).toMatchObject({
    ID: 42,
    assignedTo: 'unassigned',
    completedAt: '-',
    responseCount: 3,
    attachmentCount: 0,
  });
  expect(row.description).toHaveLength(200);
});

test('quotes CSV values that need it and doubles embedded quotes', () => {
  expect(rowsToCsv([{ ID: 1, title: 'Say "hi"', note: null }])).toBe('ID,title,note\n1,"Say ""hi""",');
  expect(rowsToCsv([{ note: 'a,b\nc' }])).toBe('note\n"a,b\nc"');
});

test.each(['=HYPERLINK("http://x.test")', '+1', '-1+1', '@SUM(A1)', '\t=1'])(
  'a ticket cannot smuggle in the formula %j',
  text => {
    const [, cell] = rowsToCsv([{ title: text }]).split('title\n');
    expect(cell.replace(/^"/, '')).toMatch(/^'/);
  },
);

test('an empty completion date stays a plain dash', () => {
  expect(rowsToCsv([{ completedAt: '-' }])).toBe('completedAt\n-');
});

test('names the file after the local day of the export', () => {
  expect(ticketExportFileName('csv', new Date(2026, 10, 20, 0, 30))).toBe('support_tickets_2026-11-20.csv');
  expect(ticketExportFileName('xlsx', new Date(2026, 10, 20, 23, 30))).toBe('support_tickets_2026-11-20.xlsx');
});
