import { translate } from '@/i18n';
import { displayNameOf } from '../../utils/chatUserUtils';
import type { PinnedMessage } from '../../hooks/usePinnedMessages';

/**
 * Strip under the conversation header with the most recently pinned message. Clicking it jumps to the
 * message; "N more" opens the details panel where every pin is listed.
 */
export function PinnedMessagesBar({
  pins,
  locale,
  formatPreview,
  onOpen,
  onShowAll,
  onUnpin,
}: {
  pins: PinnedMessage[];
  locale: string;
  formatPreview: (message: string) => string;
  onOpen: (messageId: string) => void;
  onShowAll: () => void;
  onUnpin: (messageId: string) => void;
}) {
  const latest = pins[0];
  if (!latest) return null;
  const author = displayNameOf(latest);
  const preview = formatPreview(latest.message) || translate(locale, 'chatPins.noText');
  const unpinLabel = translate(locale, 'chatPins.unpin');
  return (
    <div className="chat-pinned-bar" role="region" aria-label={translate(locale, 'chatPins.title')}>
      <svg
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M15 4l5 5-4 2-3 3 1 5-9-9 5 1 3-3z" />
      </svg>
      <button
        type="button"
        className="chat-pinned-bar-message"
        onClick={() => onOpen(latest.messageId)}
        title={`${author}: ${preview}`}
      >
        <b>{translate(locale, 'chatPins.label')}</b> <span>{preview}</span>
      </button>
      {pins.length > 1 && (
        <button type="button" className="chat-pinned-bar-more" onClick={onShowAll}>
          {translate(locale, 'chatPins.more', { count: pins.length - 1 })}
        </button>
      )}
      <button
        type="button"
        className="chat-pinned-bar-unpin"
        onClick={() => onUnpin(latest.messageId)}
        aria-label={unpinLabel}
        title={unpinLabel}
      >
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
    </div>
  );
}
