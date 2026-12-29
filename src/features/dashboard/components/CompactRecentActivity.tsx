import React from 'react';
import { useNavigate } from 'react-router-dom';
import AssignmentOutlinedIcon from '@/components/icons/material/AssignmentOutlined';
import HistoryOutlinedIcon from '@/components/icons/material/HistoryOutlined';
import SupportAgentOutlinedIcon from '@/components/icons/material/SupportAgentOutlined';
import { getT, translateFor } from '@/i18n';
import { parseBusinessTimestamp } from '@/lib/format/businessTime';
import { activityPath, describeActivity } from '../utils/activityText';
import { dashboardActivities, dashboardActivityKind } from '../utils/widgetContent';
import { DashboardCard, DashboardEmpty } from './DashboardCard';
import type { WidgetProps } from './widgetProps';

const PREVIEW_COUNT = 4;

const KIND_ICONS: Record<ReturnType<typeof dashboardActivityKind>, React.ReactNode> = {
  task: <AssignmentOutlinedIcon />,
  ticket: <SupportAgentOutlinedIcon />,
  other: <HistoryOutlinedIcon />,
};

function parseTime(value?: string | null) {
  const date = value ? parseBusinessTimestamp(value) : null;
  return date && Number.isFinite(date.getTime()) ? date : null;
}

type CompactRecentActivityProps = WidgetProps & { showTaskMetrics: boolean; showSupport: boolean };

export function CompactRecentActivity({ locale, data, showTaskMetrics, showSupport }: CompactRecentActivityProps) {
  const t = getT(locale);
  const [expanded, setExpanded] = React.useState(false);
  const listId = React.useId();
  const activities = dashboardActivities(data, showTaskMetrics, showSupport);
  const scope = data?.activityScope ?? 'self';
  return (
    <DashboardCard
      title={t(`dashboardEnterprise.activityScope.${scope}`)}
      subtitle={t(`dashboardEnterprise.activityScope.${scope}Hint`)}
      icon={<HistoryOutlinedIcon />}
      // In the card header, so the preview rows fit the card without a second scrollbar.
      action={
        activities.length > PREVIEW_COUNT ? (
          <button
            type="button"
            className="de-text-action de-activity-more"
            aria-expanded={expanded}
            aria-controls={listId}
            onClick={() => setExpanded(!expanded)}
          >
            {t(`dashboardEnterprise.activity.${expanded ? 'showLess' : 'showAll'}`, { count: activities.length })}
          </button>
        ) : undefined
      }
    >
      {activities.length ? (
        <ol id={listId} className="de-timeline">
          {activities.slice(0, expanded ? undefined : PREVIEW_COUNT).map(activity => (
            <ActivityRow key={activity.id} activity={activity} locale={locale} />
          ))}
        </ol>
      ) : (
        <DashboardEmpty
          title={translateFor(locale === 'tr', 'ui.dashboardVisualWidgets.noRecentActivity')}
          description={t('dashboardEnterprise.emptyActivityHint')}
          icon={<HistoryOutlinedIcon />}
        />
      )}
    </DashboardCard>
  );
}

type ActivityRowProps = { activity: ReturnType<typeof dashboardActivities>[number]; locale: 'tr' | 'en' };

function ActivityRow({ activity, locale }: ActivityRowProps) {
  const navigate = useNavigate();
  const path = activityPath(activity);
  const description = describeActivity(activity, locale);
  const date = parseTime(activity.occurredAt);
  return (
    <li>
      <span className="de-timeline-icon" aria-hidden="true">
        {KIND_ICONS[dashboardActivityKind(activity.type)]}
      </span>
      <div>
        {path ? (
          <button type="button" title={activity.title} onClick={() => navigate(path)}>
            {activity.title}
          </button>
        ) : (
          <p title={activity.title}>{activity.title}</p>
        )}
        <span title={description}>{description}</span>
        {date ? (
          <time dateTime={date.toISOString()}>{formatTime(date, locale)}</time>
        ) : (
          activity.time && <span>{activity.time}</span>
        )}
      </div>
    </li>
  );
}

function formatTime(date: Date, locale: 'tr' | 'en') {
  return new Intl.DateTimeFormat(locale === 'tr' ? 'tr-TR' : 'en-US', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}
