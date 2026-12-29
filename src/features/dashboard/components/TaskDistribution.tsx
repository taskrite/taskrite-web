import type { CSSProperties } from 'react';
import AssignmentOutlinedIcon from '@/components/icons/material/AssignmentOutlined';
import { getT, translateFor } from '@/i18n';
import { formatNumber } from '../utils/metricFormat';
import { DashboardCard, DashboardEmpty } from './DashboardCard';
import { WorkDonut } from './LazyDashboardCharts';
import type { WidgetProps } from './widgetProps';

const STATUS_COLORS: Record<string, string> = {
  todo: '#5b83ec',
  inprogress: '#e4ae63',
  review: '#8d8fe8',
  inreview: '#8d8fe8',
  done: '#5cb5a3',
};
const FALLBACK_COLORS = ['#5b83ec', '#8d8fe8', '#5cb5a3', '#e4ae63', '#7ba9c7', '#b89ccf'];
/** A Map, because teams name their columns freely: a plain object would also "find" a column called "constructor". */
const STATUS_TEXT_KEYS = new Map([
  ['todo', 'ui.dashboardVisualWidgets.do'],
  ['inprogress', 'ui.dashboardVisualWidgets.progress'],
  ['review', 'ui.dashboardVisualWidgets.review'],
  ['done', 'ui.dashboardVisualWidgets.done'],
]);

/** Columns that the team named itself keep their own name. */
function statusName(name: string, tr: boolean) {
  const key = STATUS_TEXT_KEYS.get(name.toLowerCase());
  return key ? translateFor(tr, key) : name;
}

type TaskDistributionProps = WidgetProps & {
  height: number;
  onOpenTasks: () => void;
  onOpenTask?: (id: string) => void;
};

export function TaskDistribution({
  theme,
  locale,
  copy,
  data,
  onOpenTasks,
  onOpenTask,
  height,
}: TaskDistributionProps) {
  const tr = locale === 'tr';
  const entries = (data?.myWorkStatusData ?? [])
    .filter(item => Number.isFinite(item.value) && item.value > 0)
    .map((item, index) => ({
      ...item,
      name: statusName(item.name, tr),
      color:
        STATUS_COLORS[item.name.toLowerCase().replace(/[\s_-]/g, '')] ??
        FALLBACK_COLORS[index % FALLBACK_COLORS.length],
    }));
  const total = entries.reduce((sum, item) => sum + item.value, 0);
  const preview = data?.openTasks?.slice(0, 2) ?? [];
  return (
    <DashboardCard
      title={getT(locale)('dashboardEnterprise.projectDistributionTitle')}
      subtitle={getT(locale)('dashboardEnterprise.projectDistributionHint')}
      icon={<AssignmentOutlinedIcon />}
      action={
        <button type="button" className="de-text-action" onClick={onOpenTasks}>
          {copy.open} <span aria-hidden="true">↗</span>
        </button>
      }
    >
      {total > 0 ? (
        <>
          <div
            className="de-distribution"
            style={{ '--de-donut-size': `${Math.max(88, Math.min(180, height - 66))}px` } as CSSProperties}
          >
            <div className="de-donut">
              <WorkDonut
                entries={entries}
                theme={theme}
                total={formatNumber(total, locale)}
                label={translateFor(tr, 'ui.dashboardVisualWidgets.openTasks')}
              />
            </div>
            <ul className="de-distribution-legend">
              {entries.map(item => (
                <li key={item.name}>
                  <div>
                    <span className="de-legend-label">
                      <i style={{ background: item.color }} />
                      {item.name}
                    </span>
                    <strong>{formatNumber(item.value, locale)}</strong>
                  </div>
                  <div className="de-legend-track" aria-hidden="true">
                    <i style={{ width: `${(item.value / total) * 100}%`, background: item.color }} />
                  </div>
                </li>
              ))}
            </ul>
          </div>
          {height >= 340 && preview.length > 0 && (
            <div className="de-task-preview">
              {preview.map(task => (
                <button type="button" key={task.id} onClick={() => (onOpenTask ? onOpenTask(task.id) : onOpenTasks())}>
                  <span>{task.title}</span>
                  <small>{task.priority}</small>
                </button>
              ))}
            </div>
          )}
        </>
      ) : (
        <DashboardEmpty
          title={translateFor(tr, 'ui.dashboardVisualWidgets.noOpenTasksPeriod')}
          description={translateFor(tr, 'ui.dashboardVisualWidgets.taskStatusesAppearWork')}
          icon={<AssignmentOutlinedIcon />}
        />
      )}
    </DashboardCard>
  );
}
