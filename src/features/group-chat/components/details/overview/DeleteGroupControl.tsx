import React from 'react';
import { chatPanelText } from '../../../utils/chatPanelText';

const TrashIcon = () => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 002 2h6a2 2 0 002-2l1-12M9 7V4h6v3" />
  </svg>
);

/** "Delete group" with an inline confirmation, since it cannot be undone. */
export function DeleteGroupControl({ locale, onDelete }: { locale: string; onDelete: () => Promise<boolean> }) {
  const [confirming, setConfirming] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const confirmRef = React.useRef<HTMLButtonElement>(null);
  React.useEffect(() => {
    if (confirming) confirmRef.current?.focus();
  }, [confirming]);

  const confirmDelete = async () => {
    setBusy(true);
    const done = await onDelete();
    // After a successful delete the panel goes away; until then the button stays disabled.
    if (!done) setBusy(false);
  };

  if (!confirming)
    return (
      <button type="button" className="chat-details-mute chat-details-danger" onClick={() => setConfirming(true)}>
        <TrashIcon />
        {chatPanelText(locale, 'deleteGroup')}
      </button>
    );
  return (
    <div
      className="chat-details-confirm"
      role="alertdialog"
      aria-label={chatPanelText(locale, 'deleteGroup')}
      aria-describedby="chat-delete-group-text"
      onKeyDown={event => {
        if (event.key === 'Escape' && !busy) setConfirming(false);
      }}
    >
      <p id="chat-delete-group-text">{chatPanelText(locale, 'deleteGroupConfirm')}</p>
      <div>
        <button type="button" onClick={() => setConfirming(false)} disabled={busy}>
          {chatPanelText(locale, 'deleteGroupCancel')}
        </button>
        <button ref={confirmRef} type="button" className="is-danger" disabled={busy} onClick={confirmDelete}>
          {chatPanelText(locale, 'deleteGroupConfirmAction')}
        </button>
      </div>
    </div>
  );
}
