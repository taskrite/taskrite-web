import { buildDashboardCopy, type DashboardCopy } from './dashboardCopy';

const PAGE_TEXT = {
  tr: {
    morning: 'Günaydın',
    afternoon: 'İyi günler',
    evening: 'İyi akşamlar',
    subtitle: 'Çalışma alanındaki güncel işleri ve aktiviteleri incele.',
    myOpenTasks: 'Açık görevler',
    myWork: 'Görev dağılımı',
    personalSummaryHint: 'Seçilen dönemde oluşturulan görevler',
  },
  en: {
    morning: 'Good morning',
    afternoon: 'Good afternoon',
    evening: 'Good evening',
    subtitle: 'Explore current work and activity in your workspace.',
    myOpenTasks: 'Open tasks',
    myWork: 'Task distribution',
    personalSummaryHint: 'Tasks created in the selected period',
  },
};

function dayPart(now: Date) {
  const hour = now.getHours();
  if (hour < 12) return 'morning';
  return hour < 18 ? 'afternoon' : 'evening';
}

/** The dashboard texts with a greeting that fits the time of day. */
export function buildPageCopy(locale: 'tr' | 'en', displayName: string, now: Date): DashboardCopy {
  const text = PAGE_TEXT[locale];
  const greeting = text[dayPart(now)];
  return {
    ...buildDashboardCopy(locale, displayName),
    greeting: displayName ? `${greeting}, ${displayName}` : greeting,
    subtitle: text.subtitle,
    myOpenTasks: text.myOpenTasks,
    myWork: text.myWork,
    personalSummaryHint: text.personalSummaryHint,
  };
}
