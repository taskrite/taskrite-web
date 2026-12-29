import React from 'react';
import { lazyWithRecovery } from '@/lib/browser/lazyWithRecovery';
import type * as Charts from './DashboardCharts';

// recharts is the largest library on the dashboard. Loading it here, apart from the page chunk, lets the
// dashboard shell, KPIs and lists paint first; the charts fill in as soon as the chart chunk arrives.
const loadCharts = () => import('./DashboardCharts');

function lazyChart<P extends object>(name: string, pick: (module: typeof Charts) => React.ComponentType<P>) {
  const Lazy = lazyWithRecovery(() => loadCharts().then(module => ({ default: pick(module) })));
  function DeferredChart(props: P) {
    return (
      <React.Suspense fallback={<div aria-hidden="true" className="h-full w-full" />}>
        <Lazy {...props} />
      </React.Suspense>
    );
  }
  DeferredChart.displayName = `Lazy${name}`;
  return DeferredChart;
}

export const WorkDonut = lazyChart('WorkDonut', module => module.WorkDonut);
export const WorkloadChart = lazyChart('WorkloadChart', module => module.WorkloadChart);
export const DeliveryChart = lazyChart('DeliveryChart', module => module.DeliveryChart);
export const TeamWeeklyChart = lazyChart('TeamWeeklyChart', module => module.TeamWeeklyChart);
