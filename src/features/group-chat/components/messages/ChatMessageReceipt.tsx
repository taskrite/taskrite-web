import React from 'react';
import Check from '@/components/icons/material/Check';
import DoneAll from '@/components/icons/material/DoneAll';

export default function ChatMessageReceipt({ status, label }: { status: 'sent' | 'read'; label: string }) {
  return (
    <span className="chat-message-receipt" role="img" tabIndex={0} aria-label={label} data-tooltip={label}>
      {status === 'read' ? <DoneAll aria-hidden="true" /> : <Check aria-hidden="true" />}
    </span>
  );
}
