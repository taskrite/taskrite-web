import React from 'react';
import { useI18n } from '@/context/LanguageContext';
import { NextIcon, PreviousIcon } from './ClockworkIcons';

/** The current period between a "previous" and a "next" arrow. */
export function PeriodNav({
  labels,
  disabled = false,
  onShift,
  children,
}: {
  /** Text keys of the arrows. */
  labels: { previous: string; next: string };
  disabled?: boolean;
  onShift: (direction: -1 | 1) => void;
  children: React.ReactNode;
}) {
  const { t } = useI18n();
  return (
    <div className="cw-period-nav">
      <button
        type="button"
        className="cw-icon-btn"
        disabled={disabled}
        onClick={() => onShift(-1)}
        aria-label={t(labels.previous)}
      >
        <PreviousIcon />
      </button>
      {children}
      <button
        type="button"
        className="cw-icon-btn"
        disabled={disabled}
        onClick={() => onShift(1)}
        aria-label={t(labels.next)}
      >
        <NextIcon />
      </button>
    </div>
  );
}
