import { getT, type Locale } from '@/i18n';
import type { DeliveryItem } from '../api/deliveryControlApi';
import { deliveryPresentation } from './riskModel';

const HOUR = 60;
const DAY = 24 * HOUR;

function durationParts(minutes: number): { unit: 'day' | 'hour' | 'minute'; count: number } {
  if (minutes >= DAY) return { unit: 'day', count: Math.floor(minutes / DAY) };
  if (minutes >= HOUR) return { unit: 'hour', count: Math.floor(minutes / HOUR) };
  return { unit: 'minute', count: minutes };
}

/** Time left ("2 days left") or, for negative minutes, time overdue. */
export function formatDuration(minutes: number | undefined, locale: Locale): string {
  if (minutes == null || !Number.isFinite(minutes)) return '—';
  const t = getT(locale);
  const { unit, count } = durationParts(Math.ceil(Math.abs(minutes)));
  return t(`deliveryWorkspace.${minutes < 0 ? 'overdueValue' : 'dueValue'}`, {
    value: t(`deliveryWorkspace.${unit}`, { count }),
  });
}

/** What the target column says: the deadline of a task, or the state of a ticket's service level. */
export function describeTarget(item: DeliveryItem, locale: Locale): string {
  const t = getT(locale);
  const minutes = item.slaRemainingMinutes ?? item.remainingMinutes;
  if (item.workType === 'Task')
    return item.dueDate || minutes != null ? formatDuration(minutes, locale) : t('deliveryWorkspace.noDeadline');

  const { activeBreach, unknownSla } = deliveryPresentation(item);
  if (activeBreach) return t('deliveryWave.signal.slaActive');
  if (unknownSla) return t('deliveryWave.signal.slaUnknown');
  if (item.slaState === 'notStarted') return t('deliveryWave.slaNotStarted');
  if (item.slaPaused) return t('deliveryWave.slaPaused');
  // The API did not classify the overrun as a breach, so the client must not present it as one.
  return minutes != null && minutes >= 0 ? formatDuration(minutes, locale) : '—';
}

/** How much of the service-level time is used (0-100), or null when there is no running clock. */
export function slaElapsedPercent(item: DeliveryItem): number | null {
  if (item.slaState !== 'active' || item.slaPercentage == null || !Number.isFinite(item.slaPercentage)) return null;
  if (deliveryPresentation(item).unknownSla) return null;
  return Math.max(0, Math.min(100, item.slaPercentage));
}
