import React from 'react';
import MicOffRounded from '@/components/icons/material/MicOffRounded';
import { useCallCopy } from '../hooks/useCallCopy';

export function MicrophoneStatus({
  muted,
  name,
  className = '',
}: {
  muted: boolean;
  name?: string;
  className?: string;
}) {
  const copy = useCallCopy();
  if (!muted) return null;
  const label = `${name ? `${name} · ` : ''}${copy('Mikrofon kapalı', 'Microphone muted')}`;
  return (
    <span className={`tr-call-microphone-status ${className}`} role="img" aria-label={label} title={label}>
      <MicOffRounded fontSize="small" aria-hidden="true" />
    </span>
  );
}
