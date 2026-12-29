import type { DashboardData } from '../types';
import type { DashboardCopy } from '../utils/dashboardCopy';
import type { ThemeMode } from './toneClasses';

export type WidgetProps = {
  theme: ThemeMode;
  locale: 'tr' | 'en';
  copy: DashboardCopy;
  data: DashboardData | null;
};
