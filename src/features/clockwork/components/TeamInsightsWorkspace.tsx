import React from 'react';
import { useI18n } from '@/context/LanguageContext';
import type { PeriodTotals, ThemeMode, WorkCategory } from '../types';
import type { ClockworkTeamAnalytics, ClockworkTrendPoint } from '../utils/model';
import type { ClockworkCategoryOption, ClockworkUserFilterOption } from '../utils/presentation';
import { formatClock, percent, targetHoursFor } from '../utils/workload';
import { ClockworkMetricStrip } from './ClockworkShared';
import { LoggedTimeTrend } from './LoggedTimeTrend';
import { ProductShare } from './ProductShare';
import { TeamMembersPanel } from './TeamMembersPanel';

export function TeamInsightsWorkspace({
  theme,
  analytics,
  trendPoints,
  categories,
  getCategoryLabel,
  members = [],
  startDate,
  endDate,
  previousTotals = null,
  previousMemberHours = null,
}: {
  theme: ThemeMode;
  analytics: ClockworkTeamAnalytics;
  trendPoints: ClockworkTrendPoint[];
  categories: ClockworkCategoryOption[];
  getCategoryLabel: (category: WorkCategory) => string;
  members?: ClockworkUserFilterOption[];
  startDate?: Date;
  endDate?: Date;
  previousTotals?: PeriodTotals | null;
  previousMemberHours?: Map<string, number> | null;
}) {
  const { t } = useI18n();
  const capacity = startDate && endDate ? targetHoursFor(startDate, endDate) : 0;
  return (
    <div className="mt-3 space-y-3">
      <ClockworkMetricStrip
        theme={theme}
        items={[
          {
            label: t('clockwork.ui.totalLogged'),
            value: formatClock(analytics.totalHours),
            hint: t('clockworkRedesign.worklogCount', { count: analytics.worklogCount }),
            footnote: previousTotals
              ? t('clockworkRedesign.previousPeriod', { hours: formatClock(previousTotals.hours) })
              : undefined,
          },
          {
            label: t('clockwork.ui.billable'),
            value: formatClock(analytics.billableHours),
            hint:
              analytics.totalHours > 0
                ? t('clockworkRedesign.rate', { percent: percent(analytics.billableHours, analytics.totalHours) })
                : t('clockwork.ui.noBillableTime'),
            tone: analytics.billableHours > 0 ? 'success' : 'neutral',
          },
          {
            label: t('clockwork.ui.activeContributors'),
            value: String(analytics.activeContributors),
            hint: t('clockwork.ui.withRecordedTime'),
          },
          {
            label: t('clockwork.ui.averagePerContributor'),
            value: formatClock(analytics.averageHoursPerContributor),
            hint:
              capacity > 0
                ? t('clockworkRedesign.capacityShare', {
                    percent: percent(analytics.averageHoursPerContributor, capacity),
                  })
                : t('clockwork.ui.loggedTimeNotProductivity'),
          },
        ]}
      />
      <div className="cw-insights-grid">
        <LoggedTimeTrend theme={theme} points={trendPoints} />
        <ProductShare theme={theme} projectTotals={analytics.projectTotals} totalHours={analytics.totalHours} />
      </div>
      <TeamMembersPanel
        theme={theme}
        memberTotals={analytics.memberTotals}
        members={members}
        capacity={capacity}
        previousMemberHours={previousMemberHours}
        categoryName={category =>
          categories.find(option => option.value === category)?.label || getCategoryLabel(category)
        }
      />
    </div>
  );
}
