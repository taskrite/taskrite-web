import React from 'react';
import { getT } from '@/i18n';
import type { DashboardPeriod } from '../types';

const PERIODS: DashboardPeriod[] = ['week', 'lastweek'];
const KEY_DIRECTIONS: Partial<Record<string, -1 | 1>> = {
  ArrowRight: 1,
  ArrowDown: 1,
  ArrowLeft: -1,
  ArrowUp: -1,
};

type PeriodSegmentProps = {
  value: DashboardPeriod;
  onChange: (period: DashboardPeriod) => void;
  disabled?: boolean;
  locale: 'tr' | 'en';
};

/** Radio group for the period; the arrow keys select and focus the neighbour as in native radio buttons. */
export function PeriodSegment({ value, onChange, disabled, locale }: PeriodSegmentProps) {
  const t = getT(locale);
  const buttons = React.useRef<Array<HTMLButtonElement | null>>([]);
  const select = (index: number) => {
    const nextIndex = (index + PERIODS.length) % PERIODS.length;
    onChange(PERIODS[nextIndex]);
    buttons.current[nextIndex]?.focus();
  };
  return (
    <div role="radiogroup" aria-label={t('dashboardEnterprise.period.label')} className="de-period-segment">
      {PERIODS.map((period, index) => (
        <button
          key={period}
          ref={element => {
            buttons.current[index] = element;
          }}
          type="button"
          role="radio"
          aria-checked={value === period}
          tabIndex={value === period ? 0 : -1}
          disabled={disabled}
          onClick={() => onChange(period)}
          onKeyDown={event => {
            const direction = KEY_DIRECTIONS[event.key];
            if (!direction) return;
            event.preventDefault();
            select(index + direction);
          }}
        >
          {t(`dashboardEnterprise.period.${period}`)}
        </button>
      ))}
    </div>
  );
}
