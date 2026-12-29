import React from 'react';
import { useI18n } from '@/context/LanguageContext';
import type { ThemeMode } from '../types';
import { shareRing, topProducts } from '../utils/productShare';
import type { ClockworkTeamAnalytics } from '../utils/model';
import { formatClock, percent } from '../utils/workload';
import { EmptyState } from './ClockworkShared';

/** One-hue ramp for the product share ring, kept apart from the category colours. */
const PRODUCT_COLORS = [
  'var(--cw-product-1)',
  'var(--cw-product-2)',
  'var(--cw-product-3)',
  'var(--cw-product-4)',
  'var(--cw-product-5)',
];

/** Share of the logged time per product, as a ring and a table. */
export function ProductShare({
  theme,
  projectTotals,
  totalHours,
}: {
  theme: ThemeMode;
  projectTotals: ClockworkTeamAnalytics['projectTotals'];
  totalHours: number;
}) {
  const { t } = useI18n();
  const products = topProducts(projectTotals, PRODUCT_COLORS.length, t('clockworkRedesign.otherProducts'));
  const shareOf = (hours: number) => t('clockworkRedesign.pct', { value: percent(hours, totalHours) });

  return (
    <section className="cw-panel">
      <h2 className="cw-panel-title">{t('clockwork.ui.timeByProject')}</h2>
      {products.length > 0 ? (
        <>
          <div
            className="cw-donut-wrap"
            role="img"
            aria-label={products
              .map(item => `${item.project} ${formatClock(item.hours)}, ${shareOf(item.hours)}`)
              .join('; ')}
          >
            <div
              className="cw-donut"
              aria-hidden="true"
              style={{
                background: shareRing(
                  products.map(item => item.hours),
                  totalHours,
                  PRODUCT_COLORS,
                ),
              }}
            >
              <div className="cw-donut-hole">
                <strong>{formatClock(totalHours)}</strong>
                <span>{t('clockworkRedesign.totalHours')}</span>
              </div>
            </div>
          </div>
          <table className="cw-mini-table">
            <thead>
              <tr>
                <th scope="col">{t('clockworkWave.project')}</th>
                <th scope="col">{t('clockwork.ui.duration')}</th>
                <th scope="col">{t('clockworkRedesign.share')}</th>
              </tr>
            </thead>
            <tbody>
              {products.map((item, index) => (
                <tr key={item.project}>
                  <th scope="row">
                    <span className="cw-cat">
                      <span aria-hidden="true" className="cw-cat-dot" style={{ background: PRODUCT_COLORS[index] }} />
                      {item.project}
                    </span>
                  </th>
                  <td>{formatClock(item.hours)}</td>
                  <td className="cw-muted">{shareOf(item.hours)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      ) : (
        <EmptyState
          theme={theme}
          title={t('clockwork.ui.noProjectData')}
          description={t('clockwork.ui.noMatchingRecords')}
          compact
        />
      )}
    </section>
  );
}
