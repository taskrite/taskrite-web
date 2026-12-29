import { field, text } from '@/lib/api/payload';

export type CalendarRealtimeAction = 'created' | 'updated' | 'deleted' | 'invitation-updated' | 'note-updated' | string;

export type CalendarChangedPayload = {
  productId: number;
  eventId: number | null;
  action: CalendarRealtimeAction;
};

export function normalizeCalendarChangedPayload(raw: unknown): CalendarChangedPayload | null {
  const productId = Number(field(raw, 'productId', 'ProductId') ?? 0);
  if (!Number.isInteger(productId) || productId <= 0) return null;

  const eventIdValue = field(raw, 'eventId', 'EventId') ?? null;
  const eventId = eventIdValue == null ? null : Number(eventIdValue);
  const action = text(raw, ['action', 'Action'], 'updated').trim() || 'updated';

  return {
    productId,
    eventId: eventId && Number.isInteger(eventId) ? eventId : null,
    action,
  };
}

export function shouldHandleCalendarChanged(
  payload: CalendarChangedPayload | null,
  currentProductId: number | null | undefined,
) {
  return Boolean(payload && currentProductId && payload.productId === Number(currentProductId));
}
