import { format } from 'date-fns';
import { escapeCsvCell, type SpreadsheetRow } from '@/lib/files/spreadsheetExport';
import type { SupportTicket } from '../types';

const DESCRIPTION_LIMIT = 200;

export function ticketExportRows(tickets: SupportTicket[], t: (key: string) => string): SpreadsheetRow[] {
  const column = (name: string) => t(`supportTickets.export.${name}`);
  return tickets.map(ticket => ({
    ID: ticket.id,
    [column('title')]: ticket.title,
    [column('description')]: ticket.description?.substring(0, DESCRIPTION_LIMIT) || '',
    [column('status')]: ticket.status,
    [column('priority')]: ticket.priority,
    [column('fromDepartment')]: ticket.fromDepartment,
    [column('toDepartment')]: ticket.toDepartment,
    [column('createdBy')]: ticket.createdBy.name,
    [column('createdByDepartment')]: ticket.createdBy.department,
    [column('assignedTo')]: ticket.assignedTo?.name || column('unassigned'),
    [column('createdAt')]: ticket.createdAt,
    [column('updatedAt')]: ticket.updatedAt,
    [column('completedAt')]: ticket.completedAt || '-',
    [column('responseCount')]: ticket.responseCount ?? ticket.responses?.length ?? 0,
    [column('attachmentCount')]: ticket.attachmentCount ?? ticket.attachments?.length ?? 0,
  }));
}

/** CSV text of the rows; ticket text comes from other people, so cells that a spreadsheet would run are defused. */
export function rowsToCsv(rows: SpreadsheetRow[]): string {
  const headers = Object.keys(rows[0] || {});
  const lines = rows.map(row => headers.map(header => escapeCsvCell(row[header])).join(','));
  return [headers.map(escapeCsvCell).join(','), ...lines].join('\n');
}

export function ticketExportFileName(extension: 'csv' | 'xlsx', now = new Date()): string {
  return `support_tickets_${format(now, 'yyyy-MM-dd')}.${extension}`;
}
