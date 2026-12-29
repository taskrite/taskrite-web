import React from 'react';
import { EnterpriseStatusBadge } from '@/components/layout/EnterpriseShell';
import { useI18n } from '@/context/LanguageContext';
import { useTheme } from '@/context/ThemeContext';
import type { AttentionSignal, SignalTone } from '../utils/attentionSignals';

/** A shape per tone, so the badge does not rely on colour alone. */
const TONE_MARKS: Record<SignalTone, string> = { danger: '!', warning: '▲', success: '✓', info: '•' };

export function SignalBadge({ signal }: { signal: AttentionSignal }) {
  const { t } = useI18n();
  const { theme } = useTheme();
  return (
    <EnterpriseStatusBadge theme={theme} tone={signal.tone}>
      <span aria-hidden="true">{TONE_MARKS[signal.tone]}</span>
      {t(signal.labelKey)}
    </EnterpriseStatusBadge>
  );
}
