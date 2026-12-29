import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import SupportTicketKpis from '../queue/SupportTicketKpis';
import SupportTicketSlaPanel from '../detail/SupportTicketSlaPanel';
import { getSlaLabel, getSlaTone } from '../../utils/ticketDisplay';
import { normalizeTicketSla } from '../../api/supportTicketApi';
import type { SupportQueueSummary, SupportTicket, TicketSla } from '../../types';

const summary: SupportQueueSummary = {
  totalCount: 900,
  open: 730,
  awaitingResponse: 200,
  slaAtRisk: 15,
  resolvedToday: 11,
  assignedToMe: 90,
  unassigned: 70,
  evaluatedAt: '2026-11-16T12:00:00+03:00',
  timeZone: 'Europe/Istanbul',
};
const sla: TicketSla = {
  status: 'breached',
  riskLevel: 'critical',
  firstResponseBreached: true,
  resolutionBreached: true,
  hasFirstResponse: true,
  firstResponseDueAt: '2026-11-16T11:00:00+03:00',
  resolutionDueAt: '2026-11-16T12:00:00+03:00',
  firstResponseTargetMinutes: 60,
  resolutionTargetMinutes: 120,
  remainingMinutes: 0,
  elapsedMinutes: 200,
  progressPercent: 100,
  reason: 'resolution_breached',
  firstResponseAt: '2026-11-16T11:15:00+03:00',
  evaluatedAt: '2026-11-16T13:30:00+03:00',
  firstResponseOverdueMinutes: 15,
  resolutionOverdueMinutes: 90,
};

test('renders authoritative KPI values and maps each card to its server scope', () => {
  const change = jest.fn();
  render(
    <SupportTicketKpis
      summary={summary}
      loading={false}
      error={false}
      locale="en"
      activeScope="all-tickets"
      onScopeChange={change}
    />,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Open Requests 730' }));
  fireEvent.click(screen.getByRole('button', { name: 'Awaiting Response 200' }));
  fireEvent.click(screen.getByRole('button', { name: 'SLA Risk 15' }));
  fireEvent.click(screen.getByRole('button', { name: 'Resolved Today 11' }));
  expect(change.mock.calls.map(args => args[0])).toEqual([
    'open-tickets',
    'awaiting-my-response',
    'sla-at-risk',
    'resolved-today',
  ]);
});

test('distinguishes loading, missing/error and a valid empty summary', () => {
  const change = jest.fn();
  const props = {
    summary: null,
    loading: true,
    error: false,
    locale: 'tr',
    activeScope: 'all-tickets' as const,
    onScopeChange: change,
  };
  const { rerender } = render(<SupportTicketKpis {...props} />);
  expect(screen.getByRole('region', { hidden: true })).toBeDefined();
  expect(screen.getAllByRole('button').every(button => (button as HTMLButtonElement).disabled)).toBe(true);
  rerender(<SupportTicketKpis {...props} loading={false} error />);
  expect(screen.getByRole('status')).toHaveTextContent('Kuyruk özeti alınamadı');
  expect(screen.queryByText('0')).not.toBeInTheDocument();
  rerender(
    <SupportTicketKpis
      {...props}
      loading={false}
      summary={{ ...summary, open: 0, awaitingResponse: 0, slaAtRisk: 0, resolvedToday: 0 }}
    />,
  );
  expect(screen.getByRole('button', { name: 'Açık talepler 0' })).toBeEnabled();
});

test('closed legacy responses retain breach history without active warning styling', () => {
  const normalized = normalizeTicketSla(sla, 'resolved')!;
  expect(normalized.isActiveRisk).toBe(false);
  expect(normalized.isHistoricalBreach).toBe(true);
  expect(getSlaTone(normalized)).toBe('neutral');
  expect(getSlaLabel(normalized, 'tr')).toBe('Geçmiş SLA ihlali');
});

test('shows independent actual delays despite clamped remainingMinutes', () => {
  render(<SupportTicketSlaPanel ticket={{ status: 'open', sla } as SupportTicket} locale="en" />);
  expect(screen.getByText('Historical SLA breach · 15 min')).toBeInTheDocument();
  expect(screen.getByText('Overdue · 1 h 30 min')).toBeInTheDocument();
  expect(screen.getAllByText(/Deadline:/)).toHaveLength(2);
});

test('freezes closed durations and never derives a delay from wall clock time', () => {
  const { container } = render(
    <SupportTicketSlaPanel
      ticket={
        {
          status: 'resolved',
          completedAt: '2026-11-16T12:30:00+03:00',
          sla: { ...sla, resolutionOverdueMinutes: 30 },
        } as SupportTicket
      }
      locale="tr"
    />,
  );
  expect(screen.getByText('Geçmiş SLA ihlali · 30 dk')).toBeInTheDocument();
  expect(container.querySelector('[data-tone="history"]')).toBeInTheDocument();
});

test('missing terminal timestamps remain unknown instead of growing overdue forever', () => {
  render(
    <SupportTicketSlaPanel
      ticket={
        {
          status: 'closed',
          sla: { ...sla, firstResponseAt: null, firstResponseOverdueMinutes: null, resolutionOverdueMinutes: null },
        } as SupportTicket
      }
      locale="en"
    />,
  );
  expect(screen.getAllByText('Historical SLA breach · Duration unavailable')).toHaveLength(2);
});
