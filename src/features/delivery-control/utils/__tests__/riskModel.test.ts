import type { DeliveryItem } from '../../api/deliveryControlApi';
import { deliveryDate, deliveryPresentation, deliverySignals } from '../riskModel';
const item = (overrides: Partial<DeliveryItem> = {}): DeliveryItem => ({
  workType: 'Task',
  id: 1,
  title: 'Delivery',
  assignee: 'Owner',
  department: '',
  priority: 'medium',
  status: 'blocked',
  riskLevel: 'Low',
  riskReason: '',
  riskReasonType: '',
  ...overrides,
});

test('backend signals are authoritative despite contradictory labels and browser timing', () => {
  expect(deliverySignals(item({ signals: ['needsReview'], remainingMinutes: -99 }), { days: 1 })).toEqual([
    'needsReview',
  ]);
  expect(deliverySignals(item({ signals: ['overdue', 'blocked', 'stale'] }), { days: 7 })).toEqual([
    'overdue',
    'blocked',
    'stale',
  ]);
});
test('missing backend signals do not become guessed risk facts', () => {
  expect(deliverySignals(item({ remainingMinutes: -5 }))).toEqual(['onTrack']);
});
test('dates use the time zone of the device and invalid data has a safe fallback', () => {
  expect(deliveryDate('invalid', 'en')).toBe('—');
  expect(deliveryDate(new Date(2026, 10, 9, 0, 1).toISOString(), 'en')).toContain('Nov 9');
});

test('task lateness and outstanding ticket SLA breaches are distinct signals', () => {
  expect(deliveryPresentation(item({ signals: ['blocked', 'overdue'] })).labels).toEqual(['overdue', 'blocked']);
  expect(
    deliveryPresentation(
      item({ workType: 'Ticket', signals: ['overdue', 'dueSoon'], resolutionBreached: true, slaState: 'active' }),
    ).labels,
  ).toEqual(['slaActive', 'dueSoon']);
});

test('a late completed first response is historical while an outstanding response is active', () => {
  const late = item({
    workType: 'Ticket',
    slaState: 'active',
    firstResponseBreached: true,
    resolutionBreached: false,
    signals: ['overdue'],
  });
  expect(deliveryPresentation(late).labels).toEqual(['slaActive']);
  expect(deliveryPresentation({ ...late, firstResponseAt: '2026-11-08T14:00:00+03:00' })).toMatchObject({
    labels: ['slaHistory'],
    activeBreach: false,
    historicalBreach: true,
  });
  expect(
    deliveryPresentation({ ...late, firstResponseAt: '2026-11-08T14:00:00+03:00', resolutionBreached: true }).labels,
  ).toEqual(['slaActive', 'slaHistory']);
});

test('unknown and partial assessments do not present healthy work', () => {
  expect(deliveryPresentation(item({ workType: 'Ticket', slaState: 'unknown', signals: ['onTrack'] })).labels).toEqual([
    'slaUnknown',
  ]);
  expect(
    deliveryPresentation(item({ assessment: 'partial', signals: ['onTrack'], dueDate: '2026-12-20' })).labels,
  ).toEqual(['unverified']);
  expect(deliveryPresentation(item({ canonicalStatus: 'delayed', signals: ['atRisk'] })).labels).toEqual(['delayed']);
});

test('an unclassified task names the missing due date or owner instead of a generic gap', () => {
  expect(deliveryPresentation(item({ assessment: 'partial', signals: ['onTrack'] })).labels).toEqual(['missingDue']);
  expect(
    deliveryPresentation(item({ assessment: 'partial', signals: ['onTrack'], dueDate: '2026-12-20', assignee: '' }))
      .labels,
  ).toEqual(['missingOwner']);
  expect(deliveryPresentation(item({ workType: 'Ticket', slaState: 'active', signals: [] })).labels).toEqual([
    'unverified',
  ]);
});
