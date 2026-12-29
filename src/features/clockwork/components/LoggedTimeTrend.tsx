import React from 'react';
import { useI18n } from '@/context/LanguageContext';
import type { ThemeMode, Translate } from '../types';
import { hourAxis, hourAxisStep } from '../utils/hourAxis';
import type { ClockworkTrendPoint } from '../utils/model';
import { formatClock } from '../utils/workload';
import { EmptyState } from './ClockworkShared';
import { HourChart } from './HourChart';

const MAX_LABELS = 12;

/** "Nov 18", "Week of Nov 15" or "Nov", depending on what the point sums up. */
function pointLabel(point: ClockworkTrendPoint, locale: string, t: Translate, long = false) {
  const [year, month, day] = point.date.split('-').map(Number);
  if (!year || !month) return point.label;
  const date = new Date(year, month - 1, day || 1);
  if (!day)
    return date.toLocaleDateString(
      locale,
      long || month === 1 ? { month: 'short', year: '2-digit' } : { month: 'short' },
    );
  const text = date.toLocaleDateString(
    locale,
    long ? { weekday: 'short', month: 'short', day: 'numeric' } : { month: 'short', day: 'numeric' },
  );
  return point.label.startsWith('Wk') ? t('clockworkWave.weekOf', { date: text }) : text;
}

export function LoggedTimeTrend({ theme, points }: { theme: ThemeMode; points: ClockworkTrendPoint[] }) {
  const { t, locale } = useI18n();
  const [showValues, setShowValues] = React.useState(false);
  const peak = Math.max(0, ...points.map(point => point.hours));
  const axis = hourAxis(peak, hourAxisStep(peak));
  const isLabelled = (index: number) => points.length <= 14 || index % Math.ceil(points.length / MAX_LABELS) === 0;

  return (
    <section className="cw-panel">
      <h2 className="cw-panel-title">{t('clockwork.ui.loggedTimeTrend')}</h2>
      {points.some(point => point.count > 0) ? (
        <div className="cw-panel-body">
          <div
            className="clockwork-trend-scroll"
            tabIndex={0}
            role="region"
            aria-label={t('clockwork.ui.loggedTimeTrend')}
          >
            <div
              className="cw-chart cw-chart-tall"
              aria-hidden="true"
              style={{ minWidth: Math.max(270, points.length * 22 + 46) }}
            >
              <HourChart
                axis={axis}
                bars={points.map((point, index) => ({
                  key: point.date,
                  hours: point.hours,
                  title: `${pointLabel(point, locale, t, true)}: ${formatClock(point.hours)} · ${t('clockwork.ui.acrossWorklogs', { count: point.count })}`,
                  label: isLabelled(index) ? pointLabel(point, locale, t) : '',
                }))}
              />
            </div>
          </div>
          <button
            type="button"
            className="clockwork-trend-toggle"
            aria-expanded={showValues}
            onClick={() => setShowValues(value => !value)}
          >
            {t('clockworkWave.trendValues')}
          </button>
          {showValues && (
            <div className="clockwork-trend-values">
              <table>
                <thead>
                  <tr>
                    <th scope="col">{t('clockwork.ui.date')}</th>
                    <th scope="col">{t('clockwork.ui.duration')}</th>
                    <th scope="col">{t('clockworkWave.worklogsColumn')}</th>
                  </tr>
                </thead>
                <tbody>
                  {points.map(point => (
                    <tr key={point.date}>
                      <th scope="row">{pointLabel(point, locale, t, true)}</th>
                      <td>{formatClock(point.hours)}</td>
                      <td>{point.count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <EmptyState
          theme={theme}
          title={t('clockwork.ui.noTrendData')}
          description={t('clockwork.ui.noMatchingRecords')}
          compact
        />
      )}
    </section>
  );
}
