import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import ArrowOutwardOutlinedIcon from '@/components/icons/material/ArrowOutwardOutlined';
import AssignmentOutlinedIcon from '@/components/icons/material/AssignmentOutlined';
import ErrorOutlineOutlinedIcon from '@/components/icons/material/ErrorOutlineOutlined';
import EventAvailableOutlinedIcon from '@/components/icons/material/EventAvailableOutlined';
import TodayOutlinedIcon from '@/components/icons/material/TodayOutlined';
import { getT } from '@/i18n';
import type { DashboardData } from '../types';
import { dashboardTaskHref, type DashboardTaskFocus } from '../utils/taskFocus';

const COLUMN_CLASSES = { 1: 'grid-cols-1', 2: 'grid-cols-2', 4: 'grid-cols-4' };

export function PersonalWorkSummary({
  data,
  locale,
  columns,
}: {
  data: DashboardData;
  locale: 'tr' | 'en';
  columns: 1 | 2 | 4;
}) {
  const t = (key: string) => getT(locale)(`dashboardEnterprise.${key}`);
  const work = data.personalWork!;
  const metrics: Array<{
    key: string;
    value: number;
    tone: string;
    focus?: DashboardTaskFocus;
    icon: ReactNode;
  }> = [
    { key: 'open', value: work.open, tone: 'blue', focus: 'open', icon: <AssignmentOutlinedIcon /> },
    { key: 'overdue', value: work.overdue, tone: 'red', focus: 'overdue', icon: <ErrorOutlineOutlinedIcon /> },
    { key: 'today', value: work.dueToday, tone: 'amber', focus: 'today', icon: <TodayOutlinedIcon /> },
    { key: 'completed', value: work.completedInPeriod, tone: 'green', icon: <EventAvailableOutlinedIcon /> },
  ];
  const number = new Intl.NumberFormat(locale);
  return (
    <section
      aria-label={t('widgets.personal-summary.title')}
      className={`de-personal-summary grid h-full gap-3 ${COLUMN_CLASSES[columns]}`}
    >
      {metrics.map(item => {
        // Colour only where something needs action (overdue / due today above zero); zero reads as calm.
        const alert = (item.key === 'overdue' || item.key === 'today') && item.value > 0;
        // A zero card would open an empty list, so it is plain text without the "open" arrow.
        const focus = item.value > 0 ? item.focus : undefined;
        const content = (
          <>
            <span className="de-kpi-label">
              <span className="de-kpi-icon" aria-hidden="true">
                {item.icon}
              </span>
              {t(item.key)}
              {focus && <ArrowOutwardOutlinedIcon className="de-kpi-link-icon" aria-hidden="true" />}
            </span>
            <strong className="de-kpi-number">
              {number.format(item.value)}
              {alert && <span className="de-kpi-flag">{t('kpiNeedsAttention')}</span>}
            </strong>
            <span className="de-kpi-description">{t(`metricHint.${item.key}`)}</span>
          </>
        );
        const className = 'de-kpi de-personal-kpi de-dashboard-card rounded-lg border';
        const state = {
          'data-tone': item.tone,
          'data-alert': alert || undefined,
          'data-zero': item.value === 0 || undefined,
        };
        return focus ? (
          <Link key={item.key} to={dashboardTaskHref(focus)} className={className} {...state}>
            {content}
          </Link>
        ) : (
          <div key={item.key} className={className} {...state}>
            {content}
          </div>
        );
      })}
    </section>
  );
}
