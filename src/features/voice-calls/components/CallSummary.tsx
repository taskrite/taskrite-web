import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import PhoneOutlined from '@/components/icons/material/PhoneOutlined';
import CloseRounded from '@/components/icons/material/CloseRounded';
import ChatBubbleOutlineRounded from '@/components/icons/material/ChatBubbleOutlineRounded';
import { useVoiceCall } from '../context/voiceCallContexts';
import { useCallCopy } from '../hooks/useCallCopy';
import { formatCallDuration } from '../hooks/useCallDuration';
import type { CallView } from '../types';
import { conversationPath } from '../utils/callNavigation';

/** After a connected call ends: who, how long, and the two likely next steps. */
export function CallSummary({ call, onClose }: { call: CallView; onClose: () => void }) {
  const { manager, state } = useVoiceCall();
  const navigate = useNavigate();
  const copy = useCallCopy();
  const [endedAt] = useState(() => Date.now());
  const start = Date.parse(call.connectedAt ?? '');
  const member = call.members.find(m => m.userId !== manager?.userId);
  const seconds = Number.isFinite(start) ? Math.max(0, Math.floor((endedAt - start) / 1000)) : 0;
  const again = () => {
    onClose();
    void manager?.start(call.groupId);
  };
  return (
    <div className="tr-call-notice tr-call-summary" role="status">
      <div className="tr-call-summary-text">
        <strong>{copy('Görüşme sona erdi', 'Call ended')}</strong>
        <span>
          {member?.name}
          {member ? ' · ' : ''}
          {formatCallDuration(seconds)}
        </span>
      </div>
      <div className="tr-call-summary-actions">
        <button
          type="button"
          onClick={() => {
            onClose();
            navigate(conversationPath(call.groupId));
          }}
        >
          <ChatBubbleOutlineRounded fontSize="small" />
          {copy('Sohbete git', 'Open chat')}
        </button>
        <button type="button" disabled={!state?.enabled || !state.online || state.busy} onClick={again}>
          <PhoneOutlined fontSize="small" />
          {copy('Tekrar ara', 'Call again')}
        </button>
        <button type="button" aria-label={copy('Kapat', 'Close')} onClick={onClose}>
          <CloseRounded fontSize="small" />
        </button>
      </div>
    </div>
  );
}
