import { UPLOAD_EXTENSIONS } from '@/lib/files/uploadTypes';
const TICKET_ATTACHMENT_MAX_BYTES = 50 * 1024 * 1024;

export interface PendingTicketAttachment {
  file: File;
  requestId: string;
  status: 'pending' | 'uploaded' | 'error';
}
export interface TicketCreateSession {
  ticketId: number | null;
  attachments: PendingTicketAttachment[];
}

/**
 * The API rejects anything above the ticket hard cap and above the plan's MaxUploadFileMb feature, so the form
 * must advertise and check the smaller of the two. A disabled or unknown feature leaves only the hard cap.
 */
export function ticketAttachmentMaxBytes(
  planFeature?: { isEnabled?: boolean | null; limitValue?: number | null } | null,
): number {
  const planMb =
    planFeature?.isEnabled !== false && typeof planFeature?.limitValue === 'number' && planFeature.limitValue > 0
      ? planFeature.limitValue
      : null;
  return planMb == null ? TICKET_ATTACHMENT_MAX_BYTES : Math.min(TICKET_ATTACHMENT_MAX_BYTES, planMb * 1024 * 1024);
}

export function attachmentAllowed(file: File, maxBytes: number = TICKET_ATTACHMENT_MAX_BYTES) {
  return (
    file.size > 0 &&
    file.size <= maxBytes &&
    UPLOAD_EXTENSIONS.includes(file.name.split('.').pop()?.toLowerCase() || '')
  );
}
export function attachmentRequestId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes, value => value.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/** Create first, then attach. Retrying a partial session never creates another ticket. */
export async function createTicketWithAttachments(
  session: TicketCreateSession,
  operations: {
    create: () => Promise<unknown>;
    upload: (ticketId: number, attachment: PendingTicketAttachment) => Promise<unknown>;
    isCurrent: () => boolean;
    update: (session: TicketCreateSession) => void;
  },
): Promise<TicketCreateSession> {
  const next: TicketCreateSession = {
    ticketId: session.ticketId,
    attachments: session.attachments.map(item => ({ ...item })),
  };
  const publish = () => {
    if (operations.isCurrent())
      operations.update({ ticketId: next.ticketId, attachments: next.attachments.map(item => ({ ...item })) });
  };
  if (!operations.isCurrent()) return next;
  if (!next.ticketId) {
    const result = (await operations.create()) as { id?: number; Id?: number; ticketId?: number } | null;
    if (!operations.isCurrent()) return next;
    const id = Number(result?.id ?? result?.Id ?? result?.ticketId);
    if (!Number.isSafeInteger(id) || id <= 0) throw new Error('SUPPORT_CREATE_ID_UNAVAILABLE');
    next.ticketId = id;
    publish();
  }
  for (const item of next.attachments) {
    if (!operations.isCurrent()) return next;
    if (item.status === 'uploaded') continue;
    try {
      await operations.upload(next.ticketId, item);
      item.status = 'uploaded';
    } catch {
      item.status = 'error';
    }
    publish();
  }
  return next;
}
