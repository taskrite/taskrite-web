import TimelineOutlinedIcon from '@/components/icons/material/TimelineOutlined';
import { getT } from '@/i18n';
import type { DashboardData } from '../types';
import { isEmptyDevelopmentFlow } from '../utils/widgetContent';
import type { DashboardCopy } from '../utils/dashboardCopy';
import type { ThemeMode } from './toneClasses';
import { EmptyBlock, WidgetFrame } from './WidgetFrame';

const TEXT = {
  tr: {
    subtitle: 'Seçili dönemde oluşturulan yetkili görevler',
    openHighPriority: 'Açık yüksek öncelikli',
    inProgress: 'Devam eden',
    pending: 'Bekleyen',
  },
  en: {
    subtitle: 'Authorized tasks created in the selected period',
    openHighPriority: 'Open high priority',
    inProgress: 'In progress',
    pending: 'Pending',
  },
};

type DevelopmentFlowWidgetProps = {
  theme: ThemeMode;
  copy: DashboardCopy;
  data: DashboardData | null;
  locale: 'tr' | 'en';
};

export function DevelopmentFlowWidget({ theme, copy, data, locale }: DevelopmentFlowWidgetProps) {
  const text = TEXT[locale];
  const isEmpty = isEmptyDevelopmentFlow(data);
  const metrics = [
    { label: text.openHighPriority, value: data?.openIssues },
    { label: text.inProgress, value: data?.weeklyInProgressTasks },
    { label: text.pending, value: data?.weeklyPendingTasks },
  ];
  const tileClass = theme === 'dark' ? 'border-slate-800 bg-slate-900/60' : 'border-slate-200 bg-slate-50';
  return (
    <WidgetFrame
      theme={theme}
      title={copy.developmentFlow}
      subtitle={isEmpty ? undefined : text.subtitle}
      icon={<TimelineOutlinedIcon className="text-[17px]" />}
    >
      {isEmpty ? (
        <EmptyBlock theme={theme}>{getT(locale)('dashboardEnterprise.emptyDevelopment')}</EmptyBlock>
      ) : (
        <div className="grid grid-cols-3 gap-2">
          {metrics.map(({ label, value }) => (
            <div key={label} className={`rounded-lg border p-3 ${tileClass}`}>
              <p className="text-2xl font-semibold de-dashboard-primary">{value ?? '—'}</p>
              <p className="mt-1 break-words text-xs de-dashboard-muted">{label}</p>
            </div>
          ))}
        </div>
      )}
    </WidgetFrame>
  );
}
