import React from 'react';
import { translateFor } from '@/i18n';

/** Phones: the comment box stays at the bottom of the screen while the details scroll. */
export function TaskPhoneComposer({
  tr,
  value,
  onChange,
  onSend,
}: {
  tr: boolean;
  value: string;
  onChange: (value: string) => void;
  onSend: () => void | Promise<void>;
}) {
  const [sending, setSending] = React.useState(false);
  const send = async () => {
    if (sending || !value.trim()) return;
    setSending(true);
    try {
      await onSend();
    } finally {
      setSending(false);
    }
  };
  return (
    <form
      className="task-phone-composer"
      onSubmit={event => {
        event.preventDefault();
        void send();
      }}
    >
      <input
        aria-label={translateFor(tr, 'ui.taskDetailDrawer.writeComment')}
        placeholder={translateFor(tr, 'ui.taskDetailDrawer.writeComment')}
        value={value}
        disabled={sending}
        onChange={event => onChange(event.target.value)}
      />
      <button
        type="submit"
        aria-label={translateFor(tr, 'ui.taskDetailDrawer.sendComment')}
        disabled={sending || !value.trim()}
      >
        <svg
          aria-hidden="true"
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
        >
          <path d="M5 12h14M13 6l6 6-6 6" />
        </svg>
      </button>
    </form>
  );
}
