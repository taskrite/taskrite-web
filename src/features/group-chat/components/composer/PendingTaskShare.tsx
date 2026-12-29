import React from 'react';
import { translate } from '@/i18n';

/**
 * Banner shown while a task waits to be shared: first pick a conversation, then confirm. Nothing is sent
 * until the person presses Share, so opening the chat from a task never posts on its own.
 */
export function PendingTaskShare({
  taskLabel,
  conversationName,
  locale,
  onShare,
  onCancel,
}: {
  taskLabel: string;
  conversationName: string | null;
  locale: string;
  onShare: () => Promise<boolean>;
  onCancel: () => void;
}) {
  const [busy, setBusy] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const share = async () => {
    setBusy(true);
    setFailed(false);
    try {
      if (!(await onShare())) setFailed(true);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="chat-pending-task-share" role="region" aria-label={translate(locale, 'ui.chatTaskShare.region')}>
      <p role="status">
        {conversationName
          ? translate(locale, 'ui.chatTaskShare.ready', { task: taskLabel, conversation: conversationName })
          : translate(locale, 'ui.chatTaskShare.pick', { task: taskLabel })}
        {failed && (
          <span className="chat-pending-task-share-error"> {translate(locale, 'ui.chatTaskShare.failed')}</span>
        )}
      </p>
      <div className="chat-pending-task-share-actions">
        {conversationName && (
          <button
            type="button"
            className="chat-pending-task-share-primary"
            disabled={busy}
            aria-busy={busy}
            onClick={() => {
              void share();
            }}
          >
            {translate(locale, 'ui.chatTaskShare.share')}
          </button>
        )}
        <button type="button" onClick={onCancel} disabled={busy}>
          {translate(locale, 'ui.chatTaskShare.cancel')}
        </button>
      </div>
    </div>
  );
}
