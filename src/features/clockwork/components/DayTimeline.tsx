import React from 'react';
import { useI18n } from '@/context/LanguageContext';
import { taskKey } from '@/features/task-management/utils/taskKey';
import type { TimeEntry } from '../types';
import type { TimedEntry } from '../utils/daySpan';
import { timelineAxis } from '../utils/daySpan';

/** Shorter blocks have no room for the task key. */
const MIN_LABELLED_MINUTES = 45;

/** Worklogs of a day on an hour axis. */
export function DayTimeline({ timed, titleOf }: { timed: TimedEntry[]; titleOf: (entry: TimeEntry) => string }) {
  const { t } = useI18n();
  const axis = timelineAxis(timed);
  const share = (minutes: number) => (minutes / (axis.end - axis.start)) * 100;
  return (
    <section aria-label={t('clockworkRedesign.dayFlow')} className="cw-day-flow">
      <h3 className="cw-section-label">{t('clockworkRedesign.dayFlow')}</h3>
      <div className="cw-timeline">
        {timed.map(({ entry, start, end }) => (
          <span
            key={entry.id}
            className="cw-timeline-block"
            data-category={entry.category}
            title={`${entry.startTime}–${entry.endTime} · ${titleOf(entry)}`}
            style={{ left: `${share(start - axis.start)}%`, width: `calc(${share(end - start)}% - 2px)` }}
          >
            {end - start >= MIN_LABELLED_MINUTES && entry.taskId ? taskKey(entry.taskId) : ''}
          </span>
        ))}
      </div>
      <div className="cw-timeline-hours" aria-hidden="true">
        {axis.hours.map(hour => (
          <span key={hour}>{String(hour).padStart(2, '0')}</span>
        ))}
      </div>
    </section>
  );
}
