import React from 'react';
import type { CustomerTicketAttachment, CustomerTicketAttachmentPolicy } from '../types';
import { attachmentErrorText, attachmentRejection } from '../utils/attachmentRules';

interface PendingAttachment {
  id: string;
  file: File;
  status: 'uploading' | 'ready' | 'failed';
  key?: string;
  error?: string;
  /** Upload failures can be retried; files rejected by the rules cannot. */
  retryable?: boolean;
}

let pendingSequence = 0;

/**
 * Uploads files as soon as they are picked (so size/plan limits surface immediately) and keeps the
 * resulting keys until the message is sent. Unsent uploads are withdrawn when the scope changes.
 */
export function useAttachmentUploads({
  locale,
  policy,
  scopeKey,
  upload,
  remove,
}: {
  locale: string;
  policy: CustomerTicketAttachmentPolicy | null;
  scopeKey: string;
  upload: (file: File) => Promise<CustomerTicketAttachment>;
  remove: (key: string) => Promise<void>;
}) {
  const [items, setItems] = React.useState<PendingAttachment[]>([]);
  const itemsRef = React.useRef(items);
  itemsRef.current = items;
  const removeRef = React.useRef(remove);
  removeRef.current = remove;

  // Withdraw unsent uploads when the ticket (or customer session) changes, and on unmount.
  React.useEffect(
    () => () => {
      const withdraw = removeRef.current;
      for (const item of itemsRef.current) if (item.key) void withdraw(item.key).catch(() => undefined);
      setItems([]);
    },
    [scopeKey],
  );

  const start = React.useCallback(
    (id: string, file: File) => {
      upload(file)
        .then(attachment =>
          setItems(current =>
            current.map(item =>
              item.id === id ? { ...item, status: 'ready', key: attachment.key, error: undefined } : item,
            ),
          ),
        )
        .catch(error =>
          setItems(current =>
            current.map(item =>
              item.id === id
                ? { ...item, status: 'failed', retryable: true, error: attachmentErrorText(locale, error, policy) }
                : item,
            ),
          ),
        );
    },
    [locale, policy, upload],
  );

  const add = React.useCallback(
    (files: FileList | File[]) => {
      const picked = Array.from(files);
      setItems(current => {
        const next = [...current];
        for (const file of picked) {
          const id = `pending-${(pendingSequence += 1)}`;
          const active = next.filter(item => item.status !== 'failed').length;
          const rejection = attachmentRejection(file, active, policy);
          const error = rejection && attachmentErrorText(locale, rejection, policy);
          next.push({ id, file, status: error ? 'failed' : 'uploading', error });
          if (!error) start(id, file);
        }
        return next;
      });
    },
    [locale, policy, start],
  );

  const discard = React.useCallback((id: string) => {
    const item = itemsRef.current.find(entry => entry.id === id);
    setItems(current => current.filter(entry => entry.id !== id));
    if (item?.key) void removeRef.current(item.key).catch(() => undefined);
  }, []);

  const retry = React.useCallback(
    (id: string) => {
      const item = itemsRef.current.find(entry => entry.id === id);
      if (!item) return;
      setItems(current =>
        current.map(entry => (entry.id === id ? { ...entry, status: 'uploading', error: undefined } : entry)),
      );
      start(id, item.file);
    },
    [start],
  );

  /** Call after a successful send: the server now owns the files, so nothing is withdrawn. */
  const commit = React.useCallback(() => setItems([]), []);

  const readyKeys = items.filter(item => item.status === 'ready' && item.key).map(item => item.key as string);
  return { items, add, discard, retry, commit, readyKeys, uploading: items.some(item => item.status === 'uploading') };
}
