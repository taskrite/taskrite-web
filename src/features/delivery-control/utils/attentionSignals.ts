import type { DeliveryItem } from '../api/deliveryControlApi';
import { deliveryPresentation, deliverySignalKeys, type DisplaySignal } from './riskModel';
import { isUnassigned } from './workItem';

export type SignalTone = 'danger' | 'warning' | 'success' | 'info';

export type AttentionSignal = {
  key: DisplaySignal;
  tone: SignalTone;
  labelKey: string;
  reasonKey: string;
};

const SIGNAL_TONES: Partial<Record<DisplaySignal, SignalTone>> = {
  overdue: 'danger',
  slaActive: 'danger',
  blocked: 'warning',
  atRisk: 'warning',
  dueSoon: 'warning',
  delayed: 'warning',
  onTrack: 'success',
};

/** Why an item needs attention, most important first; never empty. */
export const attentionSignals = (item: DeliveryItem): AttentionSignal[] =>
  deliveryPresentation(item).labels.map(key => {
    const text = deliverySignalKeys(key);
    return { key, tone: SIGNAL_TONES[key] ?? 'info', labelKey: text.label, reasonKey: text.reason };
  });

/** Signals that state a gap in the data or a past event; a severity level next to them would mislead. */
const WITHOUT_SEVERITY: DisplaySignal[] = [
  'slaHistory',
  'slaUnknown',
  'unverified',
  'missingDue',
  'missingOwner',
  'onTrack',
];
export const hasSeverity = (signal: DisplaySignal) => !WITHOUT_SEVERITY.includes(signal);

type Recommendation = DisplaySignal | 'unassigned';

/** Recommendations whose text lives in the newer `deliveryWave.next` group. */
const WAVE_RECOMMENDATIONS: Recommendation[] = [
  'unassigned',
  'slaActive',
  'slaHistory',
  'slaUnknown',
  'delayed',
  'unverified',
  'missingDue',
  'missingOwner',
];

/** The next step to suggest: missed deadlines first, then finding an owner, then the main signal. */
export function nextActionKey(item: DeliveryItem): string {
  const [head] = deliveryPresentation(item).labels;
  const missed = head === 'overdue' || head === 'slaActive';
  const recommendation: Recommendation = !missed && isUnassigned(item) ? 'unassigned' : head;
  return WAVE_RECOMMENDATIONS.includes(recommendation)
    ? `deliveryWave.next.${recommendation}`
    : `deliveryWorkspace.next_${recommendation}`;
}
