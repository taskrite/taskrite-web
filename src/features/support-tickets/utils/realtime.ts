import { field, text } from '@/lib/api/payload';

export type SupportTicketRealtimeAction =
  'created' | 'updated' | 'deleted' | 'response-added' | 'response-deleted' | 'converted-to-task' | string;

export type SupportTicketChangedPayload = {
  productId: number;
  ticketId: number | null;
  action: SupportTicketRealtimeAction;
};

export function normalizeSupportTicketChangedPayload(raw: unknown): SupportTicketChangedPayload | null {
  const productId = Number(field(raw, 'productId', 'ProductId') ?? 0);
  if (!Number.isInteger(productId) || productId <= 0) return null;

  const ticketIdValue = field(raw, 'ticketId', 'TicketId', 'id', 'Id') ?? null;
  const ticketId = ticketIdValue == null ? null : Number(ticketIdValue);
  const action = text(raw, ['action', 'Action'], 'updated').trim() || 'updated';

  return {
    productId,
    ticketId: ticketId && Number.isInteger(ticketId) ? ticketId : null,
    action,
  };
}

export function shouldHandleSupportTicketChanged(
  payload: SupportTicketChangedPayload | null,
  currentProductId: number | null | undefined,
) {
  return Boolean(payload && currentProductId && payload.productId === Number(currentProductId));
}
