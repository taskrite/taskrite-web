import React from 'react';
import { useI18n } from '@/context/LanguageContext';
import type { FormatDate } from '../types';
import { hourAxis } from '../utils/hourAxis';
import { DAILY_TARGET_HOURS, formatClock, sumPerWeek, type DayHours } from '../utils/workload';
import { HourChart } from './HourChart';

/** Longer periods are summed per week; more bars than this also label only every second one. */
const MAX_DAILY_BARS = 14;

/** Hours per day with an hour axis and the daily target line; long ranges are summed per week. */
export function DailyDistribution({ days, formatDate }: { days: DayHours[]; formatDate: FormatDate }) {
  const { t } = useI18n();
  const byWeek = days.length > MAX_DAILY_BARS;
  const bars = byWeek ? sumPerWeek(days) : days;
  const peak = Math.max(0, ...bars.map(bar => bar.hours));
  const axis = byWeek ? hourAxis(peak, 10, 40) : hourAxis(peak, 2, 10);
  const label = ({ date }: DayHours) =>
    byWeek
      ? t('clockworkWave.weekOf', { date: formatDate(date, { month: 'short', day: 'numeric' }) })
      : formatDate(date, { weekday: 'short' });
  const summary = bars.map(bar => `${label(bar)} ${formatClock(bar.hours)}`).join(', ');
  const target = t('clockworkRedesign.dailyTarget', { target: formatClock(DAILY_TARGET_HOURS) });

  return (
    <section className="cw-panel">
      <h2 className="cw-panel-title">
        {t(byWeek ? 'clockworkRedesign.weeklyDistribution' : 'clockworkRedesign.dailyDistribution')}
      </h2>
      <div className="cw-chart" role="img" aria-label={byWeek ? summary : `${summary} · ${target}`}>
        <HourChart
          axis={axis}
          hidden
          bars={bars.map((bar, index) => ({
            key: bar.date,
            hours: bar.hours,
            value: bar.hours > 0 ? formatClock(bar.hours) : undefined,
            label: bars.length <= MAX_DAILY_BARS || index % 2 === 0 ? label(bar) : '',
          }))}
        >
          {!byWeek ? (
            <span className="cw-chart-target" style={{ bottom: `${(DAILY_TARGET_HOURS / axis.max) * 100}%` }}>
              <span>{t('clockworkRedesign.targetLine', { hours: DAILY_TARGET_HOURS })}</span>
            </span>
          ) : null}
        </HourChart>
      </div>
      {!byWeek ? (
        <p className="cw-panel-note">{t('clockworkRedesign.chartNote', { hours: DAILY_TARGET_HOURS })}</p>
      ) : null}
    </section>
  );
}
