import React from 'react';
import { useI18n } from '@/context/LanguageContext';
import { barHeight, type hourAxis } from '../utils/hourAxis';

type Axis = ReturnType<typeof hourAxis>;
export type ChartBar = { key: string; hours: number; label: string; title?: string; value?: string };

const columns = (count: number) => ({ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` });

/** Bars against an hour axis. The caller wraps it in the element that names the chart for assistive technology. */
export function HourChart({
  axis,
  bars,
  hidden,
  children,
}: {
  axis: Axis;
  bars: ChartBar[];
  /** Hide each part from assistive technology, for a wrapper that is itself announced as an image. */
  hidden?: boolean;
  /** Drawn over the grid lines, e.g. the target line. */
  children?: React.ReactNode;
}) {
  const { t } = useI18n();
  const at = (hours: number) => ({ bottom: `${(hours / axis.max) * 100}%` });
  const ariaHidden = hidden || undefined;
  return (
    <>
      <div className="cw-chart-axis" aria-hidden={ariaHidden}>
        {axis.ticks.map(tick => (
          <span key={tick} style={at(tick)}>
            {t('clockworkRedesign.hoursShort', { hours: tick })}
          </span>
        ))}
      </div>
      <div className="cw-chart-plot" aria-hidden={ariaHidden}>
        {axis.ticks.slice(1).map(tick => (
          <span key={tick} className="cw-chart-grid" style={at(tick)} />
        ))}
        {children}
        <div className="cw-chart-bars" style={columns(bars.length)}>
          {bars.map(bar => (
            <span key={bar.key} className="cw-chart-col" title={bar.title}>
              {bar.value ? <span className="cw-chart-value">{bar.value}</span> : null}
              <span
                className="cw-chart-bar"
                data-empty={bar.hours > 0 ? undefined : true}
                style={{ height: `${barHeight(bar.hours, axis.max)}%` }}
              />
            </span>
          ))}
        </div>
      </div>
      <span />
      <div className="cw-chart-labels" aria-hidden={ariaHidden} style={columns(bars.length)}>
        {bars.map(bar => (
          <span key={bar.key}>{bar.label}</span>
        ))}
      </div>
    </>
  );
}
