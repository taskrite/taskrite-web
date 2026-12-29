import { formatCalendarDay } from '@/lib/format/businessTime';
import { useNavigate } from 'react-router-dom';
import TimelineOutlinedIcon from '@/components/icons/material/TimelineOutlined';
import { getT, translateFor } from '@/i18n';
import { hasWorkActivity } from '../utils/widgetContent';
import { formatNumber } from '../utils/metricFormat';
import { chartColors } from './chartTheme';
import { DashboardCard, DashboardEmpty } from './DashboardCard';
import { DeliveryChart } from './LazyDashboardCharts';
import type { WidgetProps } from './widgetProps';

/** With fewer events the totals in the legend already say everything. */
const MIN_CHART_EVENTS = 3;

/** The server also sends ready-made labels; only real dates are formatted. */
function formatDay(value: string, locale: 'tr' | 'en') {
  if (!/^\d{4}-\d{2}-\d{2}/.test(value)) return value;
  return formatCalendarDay(value, locale === 'tr' ? 'tr-TR' : 'en-US', { day: 'numeric', month: 'short' });
}

export function WorkActivity({ theme, locale, copy, data }: WidgetProps) {
  const tr = locale === 'tr';
  const navigate = useNavigate();
  const hasActivity = hasWorkActivity(data);
  const entries = data?.weeklyProgressData ?? [];
  const created = entries.reduce((sum, item) => sum + item.created, 0);
  const completed = entries.reduce((sum, item) => sum + item.completed, 0);
  return (
    <DashboardCard
      title={copy.deliveryRhythm}
      subtitle={
        hasActivity ? translateFor(tr, 'ui.dashboardVisualWidgets.creationCompletionEventsSelected') : undefined
      }
      icon={<TimelineOutlinedIcon />}
    >
      {hasActivity ? (
        <div className="de-activity-chart">
          <div className="de-chart-legend">
            <span>
              <i style={{ background: chartColors.created }} />
              {copy.created}
              <strong>{formatNumber(created, locale)}</strong>
            </span>
            <span>
              <i style={{ background: chartColors.completed }} />
              {copy.completed}
              <strong>{formatNumber(completed, locale)}</strong>
            </span>
          </div>
          {created + completed >= MIN_CHART_EVENTS && (
            <div className="de-chart-canvas">
              <DeliveryChart
                entries={entries}
                theme={theme}
                createdLabel={copy.created}
                completedLabel={copy.completed}
                formatDate={value => formatDay(value, locale)}
              />
            </div>
          )}
        </div>
      ) : (
        <DashboardEmpty
          title={translateFor(tr, 'ui.dashboardVisualWidgets.noWorkActivityYet')}
          description={getT(locale)('dashboardEnterprise.emptyRhythmHint')}
          icon={<TimelineOutlinedIcon />}
          action={{
            label: getT(locale)('dashboardEnterprise.openBoardAction'),
            onClick: () => navigate('/crm/task-management'),
          }}
        />
      )}
    </DashboardCard>
  );
}
