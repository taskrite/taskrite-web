import React from 'react';
import { deletePortalAttachment, sendCustomerPortalMessage, uploadPortalAttachment } from '../api/customerPortal';
import { CUSTOMER_TICKET_LIMITS, type CustomerPortalTicket, type CustomerTicketAttachmentPolicy } from '../types';
import { useAttachmentUploads } from './useAttachmentUploads';

/** Draft of the reply to the opened request: text, files and sending. Opening another request starts a new draft. */
export function usePortalReply({
  accessKey,
  locale,
  policy,
  ticketKey,
  selectedId,
  onSent,
  onError,
}: {
  accessKey: string;
  locale: string;
  policy: CustomerTicketAttachmentPolicy | null;
  ticketKey: string | undefined;
  selectedId: string | null;
  onSent: (ticket: CustomerPortalTicket) => void;
  onError: (error: unknown) => void;
}) {
  const [body, setBody] = React.useState('');
  const [sending, setSending] = React.useState(false);
  const upload = React.useCallback(
    (file: File) => uploadPortalAttachment(accessKey, file, ticketKey),
    [accessKey, ticketKey],
  );
  const remove = React.useCallback((key: string) => deletePortalAttachment(accessKey, key), [accessKey]);
  const files = useAttachmentUploads({ locale, policy, scopeKey: ticketKey ?? 'none', upload, remove });

  React.useEffect(() => {
    setBody('');
  }, [selectedId]);

  const tooLong = body.length > CUSTOMER_TICKET_LIMITS.body;
  const empty = !body.trim() && files.readyKeys.length === 0;

  const send = async () => {
    if (!ticketKey || sending) return;
    const messageBody = body.trim();
    if (empty || messageBody.length > CUSTOMER_TICKET_LIMITS.body || files.uploading) return;
    setSending(true);
    try {
      const updated = await sendCustomerPortalMessage(accessKey, ticketKey, {
        messageBody,
        attachmentKeys: files.readyKeys,
      });
      files.commit();
      setBody('');
      onSent(updated);
    } catch (error) {
      onError(error);
    } finally {
      setSending(false);
    }
  };

  return { body, setBody, files, sending, send, tooLong, canSend: !empty && !tooLong && !files.uploading };
}
