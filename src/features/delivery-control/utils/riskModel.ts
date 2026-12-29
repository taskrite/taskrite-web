import type { DeliveryItem } from '../api/deliveryControlApi';
import { formatCalendarDay, parseBusinessTimestamp } from '@/lib/format/businessTime';

export type RiskSignal = 'overdue' | 'blocked' | 'atRisk' | 'needsReview' | 'dueSoon' | 'stale' | 'onTrack';
export type DisplaySignal =
  RiskSignal | 'slaActive' | 'slaHistory' | 'slaUnknown' | 'unverified' | 'delayed' | 'missingDue' | 'missingOwner';
type RiskContext = { days: number };
const signalOrder: RiskSignal[] = ['overdue', 'blocked', 'atRisk', 'needsReview', 'dueSoon', 'stale', 'onTrack'];
// The API owns classification. No deadline/status inference is performed in the client.
export function deliverySignals(item: DeliveryItem, _context?: RiskContext): RiskSignal[] {
  return item.signals?.length ? item.signals : ['onTrack'];
}

export function deliveryPresentation(item: DeliveryItem) {
  const isTicket = item.workType === 'Ticket';
  const historicalBreach = isTicket && item.firstResponseBreached === true && Boolean(item.firstResponseAt);
  const unknownSla =
    isTicket && (item.slaState === 'unknown' || (item.slaState == null && item.assessment === 'partial'));
  const activeBreach =
    isTicket &&
    !unknownSla &&
    item.slaState !== 'notStarted' &&
    item.slaPaused !== true &&
    (item.resolutionBreached === true ||
      (item.firstResponseBreached === true && !item.firstResponseAt) ||
      (item.resolutionBreached == null &&
        item.firstResponseBreached == null &&
        item.riskReasonType === 'SLA_BREACHED'));
  const signals = deliverySignals(item);
  const known = signalOrder.filter(
    key =>
      signals.includes(key) &&
      (key !== 'onTrack' ||
        (signals.length === 1 && !unknownSla && item.assessment !== 'partial' && Boolean(item.signals?.length))),
  );
  const labels = known.map<DisplaySignal>(key =>
    key === 'overdue' && isTicket
      ? activeBreach
        ? 'slaActive'
        : historicalBreach
          ? 'slaHistory'
          : 'unverified'
      : key === 'atRisk' && !isTicket && item.canonicalStatus === 'delayed'
        ? 'delayed'
        : key,
  );
  if (historicalBreach && !labels.includes('slaHistory')) labels.push('slaHistory');
  if (unknownSla) labels.push('slaUnknown');
  // With nothing classified, name what is missing instead of a generic "assessment incomplete".
  if (!labels.length)
    labels.push(
      !isTicket && !item.dueDate
        ? 'missingDue'
        : !isTicket && !item.assigneeUserId && !item.assignee?.trim()
          ? 'missingOwner'
          : 'unverified',
    );
  return { labels, activeBreach, historicalBreach, unknownSla };
}

export function deliverySignalKeys(key: DisplaySignal) {
  if (key === 'overdue') return { label: 'deliveryWorkspace.overdueSignal', reason: 'deliveryWave.taskOverdueReason' };
  if (['slaActive', 'slaHistory', 'slaUnknown', 'unverified', 'delayed', 'missingDue', 'missingOwner'].includes(key))
    return { label: `deliveryWave.signal.${key}`, reason: `deliveryWave.reason.${key}` };
  return {
    label: `deliveryWorkspace.${key === 'dueSoon' ? 'dueSoonSignal' : key}`,
    reason: `deliveryWorkspace.${key}Reason`,
  };
}

/** A task's due date names a day, so it is the same in every time zone. */
export const deliveryDueDate = (value: string | undefined, locale: string) => formatCalendarDay(value, locale);

/** A moment, in the time zone of the device. */
export function deliveryDate(value: string | undefined, locale: string) {
  if (!value) return '—';
  const date = parseBusinessTimestamp(value);
  return Number.isFinite(date.getTime())
    ? new Intl.DateTimeFormat(locale, {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(date)
    : '—';
}
