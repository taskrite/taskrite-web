import React from 'react';
import { useI18n } from '@/context/LanguageContext';
import type { TimeEntry, WorkCategory } from '../types';
import { hoursPerCategory } from '../utils/summary';
import { formatClock, percent } from '../utils/workload';

export function CategoryTotals({
  entries,
  totalHours,
  getCategoryLabel,
}: {
  entries: TimeEntry[];
  totalHours: number;
  getCategoryLabel: (category: WorkCategory) => string;
}) {
  const { t } = useI18n();
  const totals = React.useMemo(() => hoursPerCategory(entries), [entries]);
  return (
    <section className="cw-panel">
      <h2 className="cw-panel-title">{t('clockwork.ui.timeByCategory')}</h2>
      {totals.length > 0 ? (
        <table className="cw-mini-table">
          <tbody>
            {totals.map(([category, hours]) => (
              <tr key={category}>
                <th scope="row">
                  <span className="cw-cat">
                    <span aria-hidden="true" className="cw-cat-dot" data-category={category} />
                    {getCategoryLabel(category)}
                  </span>
                </th>
                <td>{formatClock(hours)}</td>
                <td className="cw-muted">{t('clockworkRedesign.pct', { value: percent(hours, totalHours) })}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="cw-panel-empty">{t('clockwork.ui.noCategoryData')}</p>
      )}
    </section>
  );
}
