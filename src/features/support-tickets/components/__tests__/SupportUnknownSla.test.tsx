import React from 'react';
import { render, screen } from '@testing-library/react';
import SupportTicketSlaPanel from '../detail/SupportTicketSlaPanel';
import SupportTicketKpis from '../queue/SupportTicketKpis';
import { getSlaLabel, getSlaTone } from '../../utils/ticketDisplay';
import { normalizeTicketSla } from '../../api/supportTicketApi';
import type { SupportTicket, TicketSla } from '../../types';

const unknown: TicketSla = {
  contractVersion: 2,
  isVerifiable: false,
  status: 'unknown',
  riskLevel: 'none',
  firstResponseOutcome: 'unknown',
  resolutionOutcome: 'unknown',
  firstResponseBreached: false,
  resolutionBreached: false,
  hasFirstResponse: false,
  firstResponseDueAt: '2026-11-01T11:00:00+03:00',
  resolutionDueAt: '2026-11-01T14:00:00+03:00',
  firstResponseTargetMinutes: 60,
  resolutionTargetMinutes: 240,
  remainingMinutes: 0,
  elapsedMinutes: 0,
  progressPercent: 0,
  reason: 'unverifiable_completion',
};

test.each([
  ['en', 'SLA unknown', 'Unverifiable'],
  ['tr', 'SLA bilinmiyor', 'Doğrulanamıyor'],
])('terminal unknown is neutral and does not invent met or breached: %s', (locale, label, stage) => {
  const normalized = normalizeTicketSla(unknown, 'closed')!;
  expect(normalized.isActiveRisk).toBe(false);
  expect(getSlaTone(normalized)).toBe('neutral');
  expect(getSlaLabel(normalized, locale)).toBe(label);
  const { container } = render(
    <SupportTicketSlaPanel ticket={{ status: 'closed', sla: normalized } as SupportTicket} locale={locale} />,
  );
  expect(screen.getByText(label)).toBeInTheDocument();
  expect(screen.getAllByText(stage)).toHaveLength(2);
  expect(container.querySelector('[data-tone="unknown"]')).toBeInTheDocument();
  expect(screen.queryByText('SLA met')).not.toBeInTheDocument();
});
test.each([
  ['met', false, 'SLA met'],
  ['breached', true, 'Historical SLA breach · 1 min'],
])('preserves proven first response %s beside unknown resolution', (outcome, breached, label) => {
  const sla = {
    ...unknown,
    hasFirstResponse: true,
    firstResponseOutcome: outcome,
    firstResponseAt: '2026-11-01T11:01:00+03:00',
    firstResponseBreached: breached,
    firstResponseOverdueMinutes: breached ? 1 : 0,
    isHistoricalBreach: breached,
  } as TicketSla;
  render(<SupportTicketSlaPanel ticket={{ status: 'closed', sla } as SupportTicket} locale="en" />);
  expect(screen.getByText('SLA unknown')).toBeInTheDocument();
  expect(screen.getByText(label)).toBeInTheDocument();
  expect(screen.getByText('Unverifiable')).toBeInTheDocument();
});
test('unknown summary coverage is server supplied and does not add a fifth KPI', () => {
  render(
    <SupportTicketKpis
      summary={{
        totalCount: 100,
        open: 20,
        awaitingResponse: 10,
        slaAtRisk: 3,
        resolvedToday: 5,
        assignedToMe: 5,
        unassigned: 5,
        unverifiableSla: 75,
        evaluatedAt: '2026-11-17T12:00:00+03:00',
        timeZone: 'Europe/Istanbul',
      }}
      loading={false}
      error={false}
      locale="en"
      activeScope="all-tickets"
      onScopeChange={() => {}}
    />,
  );
  expect(screen.getAllByRole('button')).toHaveLength(4);
  expect(screen.getByText(/75 completed requests have an unverifiable/)).toBeInTheDocument();
});
