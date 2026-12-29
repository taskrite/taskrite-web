import { useNavigate } from 'react-router-dom';
import TimelineOutlinedIcon from '@/components/icons/material/TimelineOutlined';
import { getT } from '@/i18n';
import type { DashboardData } from '../types';
import { formatShortDate } from '../utils/dashboardDate';
import { DashboardCard, DashboardEmpty } from './DashboardCard';
import type { WidgetProps } from './widgetProps';

type Locale = 'tr' | 'en';
type Sprint = NonNullable<DashboardData['activeSprints']>[number];

const MAX_SPRINTS = 3;

function translator(locale: Locale) {
  return (key: string, params?: Record<string, string | number>) => getT(locale)(`dashboardEnterprise.${key}`, params);
}

export function ActiveSprintWidget({ data, locale }: Pick<WidgetProps, 'data' | 'locale' | 'theme'>) {
  const navigate = useNavigate();
  const t = translator(locale);
  const sprints = data?.activeSprints ?? [];
  const isAvailable = data?.sprintDataAvailable === true;
  const renderSprints = () => {
    if (!isAvailable) return <DashboardEmpty title={t('sprintUnavailable')} />;
    if (!sprints.length) return <DashboardEmpty title={t('noSprint')} description={t('noSprintHint')} />;
    return (
      <div className="de-sprint-list">
        {sprints.slice(0, MAX_SPRINTS).map(sprint => (
          <SprintRow key={sprint.id} sprint={sprint} locale={locale} />
        ))}
      </div>
    );
  };
  return (
    <DashboardCard
      title={t('activeSprint')}
      subtitle={t('sprintHint')}
      icon={<TimelineOutlinedIcon />}
      action={
        isAvailable ? (
          <button type="button" className="de-text-action" onClick={() => navigate('/crm/task-backlog?tab=sprints')}>
            {t('backlog')} ↗
          </button>
        ) : undefined
      }
    >
      {renderSprints()}
    </DashboardCard>
  );
}

/** Label and tone for the time that is left; undefined when the sprint has no end date. */
function describeRemainingDays(days: number | null | undefined, t: ReturnType<typeof translator>) {
  if (days == null) return undefined;
  if (days < 0) return { label: t('sprintEnded'), tone: 'neutral' };
  return {
    label: days === 0 ? t('sprintLastDay') : t('sprintDaysLeft', { days }),
    tone: days <= 2 ? 'warning' : 'information',
  };
}

function SprintRow({ sprint, locale }: { sprint: Sprint; locale: Locale }) {
  const navigate = useNavigate();
  const t = translator(locale);
  const hasTasks = sprint.totalTasks > 0;
  const percent = hasTasks
    ? Math.max(0, Math.min(100, Math.round((100 * sprint.completedTasks) / sprint.totalTasks)))
    : 0;
  const remaining = describeRemainingDays(sprint.remainingDays, t);
  return (
    <article>
      <div className="de-sprint-head">
        <button type="button" onClick={() => navigate(`/crm/task-backlog?tab=sprints&section=sprint-${sprint.id}`)}>
          {sprint.name}
        </button>
        {remaining && (
          <span className="tr-status-pill de-sprint-days" data-tone={remaining.tone}>
            {remaining.label}
          </span>
        )}
      </div>
      <p>
        {formatShortDate(sprint.startDate, locale)} – {formatShortDate(sprint.endDate, locale)}
      </p>
      <div className="de-sprint-meter">
        <span>{t('progress', { completed: sprint.completedTasks, total: sprint.totalTasks })}</span>
        {hasTasks && <strong>{t('sprintPercent', { value: percent })}</strong>}
      </div>
      {hasTasks && (
        <div
          role="progressbar"
          aria-label={`${sprint.name}: ${t('sprintPercent', { value: percent })}`}
          aria-valuenow={percent}
          aria-valuemin={0}
          aria-valuemax={100}
          className="de-sprint-progress"
        >
          <i style={{ width: `${percent}%` }} />
        </div>
      )}
    </article>
  );
}
