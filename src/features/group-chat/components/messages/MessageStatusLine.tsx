import clsx from 'clsx';
import { translate, type Locale } from '@/i18n';
import type { ChatMessage } from '../../types';
import ChatMessageReceipt from './ChatMessageReceipt';

type Delivery = 'sending' | 'failed' | 'sent' | 'read';

function deliveryOf(message: ChatMessage): Delivery {
  if (message.deliveryStatus === 'failed' || message.deliveryStatus === 'sending') return message.deliveryStatus;
  return message.isRead ? 'read' : 'sent';
}

function readersLabel(readCount: number, locale: Locale): string {
  return readCount > 1
    ? translate(locale, 'chatConversation.readByCount', { count: readCount })
    : translate(locale, 'chatConversation.readShort');
}

type OwnMessageProps = {
  message: ChatMessage;
  delivery: Delivery;
  retryDisabled: boolean;
  locale: Locale;
  onRetry: (message: ChatMessage) => void;
  onDiscard: (message: ChatMessage) => void;
};

/** How far the user's own message got, and what can be done when it did not get anywhere. */
function OwnMessageDelivery({ message, delivery, retryDisabled, locale, onRetry, onDiscard }: OwnMessageProps) {
  const label = translate(locale, `chatConversation.${delivery}`);
  if (delivery === 'sent' || delivery === 'read')
    return (
      <>
        <ChatMessageReceipt status={delivery} label={label} />
        {delivery === 'read' && (
          <span className="chat-message-readers">{readersLabel(message.readCount ?? 0, locale)}</span>
        )}
      </>
    );
  return (
    <>
      <span>{label}</span>
      {delivery === 'failed' && (
        <>
          {/* Without its client id a retry could send the message twice. */}
          {message.clientMessageId && (
            <button type="button" disabled={retryDisabled} onClick={() => onRetry(message)}>
              {translate(locale, 'chatConversation.retry')}
            </button>
          )}
          <button type="button" disabled={retryDisabled} onClick={() => onDiscard(message)}>
            {translate(locale, 'chatConversation.discard')}
          </button>
        </>
      )}
    </>
  );
}

/** The small line under a message: edited marker, delivery state and retry. Screen readers always get it. */
export function MessageStatusLine({
  message,
  isOwn,
  visible,
  authorAndTime,
  ...own
}: Omit<OwnMessageProps, 'delivery'> & {
  isOwn: boolean;
  visible: boolean;
  /** Spoken for follow-up messages, whose row shows no name. */
  authorAndTime: string | null;
}) {
  const delivery = deliveryOf(message);
  const hasVisibleContent = isOwn || message.editedAt;
  return (
    <div
      className={clsx('chat-message-meta', !(visible && hasVisibleContent) && 'sr-only')}
      data-delivery={isOwn ? delivery : undefined}
    >
      {authorAndTime !== null && <span className="sr-only">{authorAndTime}</span>}
      {message.editedAt && !message.deletedAt ? (
        <span className="chat-message-edited">({translate(own.locale, 'ui.chatMessageLifecycle.edited')})</span>
      ) : null}
      {isOwn && <OwnMessageDelivery message={message} delivery={delivery} {...own} />}
    </div>
  );
}
