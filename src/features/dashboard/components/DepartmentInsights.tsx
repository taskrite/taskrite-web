import InsightsOutlinedIcon from '@/components/icons/material/InsightsOutlined';
import { translateFor } from '@/i18n';
import type { DashboardDepartment } from '../types';
import { insightPresentation } from '../utils/widgetContent';
import { DashboardCard, DashboardEmpty } from './DashboardCard';
import type { WidgetProps } from './widgetProps';

type DepartmentInsightsProps = Pick<WidgetProps, 'locale' | 'copy' | 'data'> & {
  department: DashboardDepartment;
  showTaskMetrics: boolean;
  width: number;
  height: number;
};

export function DepartmentInsights({
  locale,
  copy,
  data,
  department,
  showTaskMetrics,
  width,
  height,
}: DepartmentInsightsProps) {
  const tr = locale === 'tr';
  const { rows, missing } = insightPresentation(data, department, showTaskMetrics, locale);
  const rowList = (
    <dl>
      {rows.map(row => (
        <div key={row.label}>
          <dt title={row.hint}>{row.label}</dt>
          <dd>{row.value}</dd>
        </div>
      ))}
    </dl>
  );

  const fitsOneLine = width >= 640 && height <= 120;
  if (fitsOneLine) {
    return (
      <section className="de-dashboard-card de-insights-strip">
        <h2>
          <InsightsOutlinedIcon />
          {copy.departmentInsights}
        </h2>
        {rows.length ? rowList : <p>{translateFor(tr, 'ui.dashboardVisualWidgets.indicatorsWillAppearWhen')}</p>}
      </section>
    );
  }
  return (
    <DashboardCard title={copy.departmentInsights} icon={<InsightsOutlinedIcon />}>
      {rows.length ? (
        <div className="de-insights">
          {rowList}
          {missing > 0 && (
            <p className="de-metric-note">
              {translateFor(tr, 'ui.dashboardVisualWidgets.additionalIndicatorsNeedEligible')}
            </p>
          )}
        </div>
      ) : (
        <DashboardEmpty
          title={translateFor(tr, 'ui.dashboardVisualWidgets.notEnoughInsightData')}
          description={translateFor(tr, 'ui.dashboardVisualWidgets.completionSlaIndicatorsAppear')}
        />
      )}
    </DashboardCard>
  );
}
