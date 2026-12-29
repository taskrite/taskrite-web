import ChevronRightRounded from '@/components/icons/material/ChevronRightRounded';
import PushPinOutlined from '@/components/icons/material/PushPinOutlined';
import type { ChatMessage } from '../../../types';
import { compactStamp } from '../../../utils/chatDates';
import { chatPanelText } from '../../../utils/chatPanelText';
import { displayNameOf } from '../../../utils/chatUserUtils';

export function PinnedPreview({
  messages,
  locale,
  formatPreview,
  onOpen,
}: {
  messages: ChatMessage[];
  locale: string;
  formatPreview: (message: string) => string;
  onOpen?: (messageId: string) => void;
}) {
  if (!messages.length) return <p className="chat-details-empty">{chatPanelText(locale, 'pinnedEmpty')}</p>;
  return (
    <ul className="chat-pinned-list">
      {messages.map(message => {
        const content = (
          <>
            <PushPinOutlined fontSize="inherit" aria-hidden="true" />
            <span className="chat-pinned-text">
              <strong>
                {displayNameOf(message)}
                <time>{compactStamp(message.sentAt, locale)}</time>
              </strong>
              <span>{formatPreview(message.message)}</span>
            </span>
            {onOpen && <ChevronRightRounded fontSize="inherit" aria-hidden="true" />}
          </>
        );
        return (
          <li key={message.id}>
            {onOpen ? (
              <button type="button" onClick={() => onOpen(message.id)}>
                {content}
              </button>
            ) : (
              <div>{content}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
