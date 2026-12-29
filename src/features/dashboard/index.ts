export {
  fetchDashboardDataByProduct,
  fetchCurrentDashboardContext,
  invalidateDashboardDataCache,
  saveDashboardWidgetPreferences,
} from './api/dashboardApi';
export { layoutToPreferences, normalizeDashboardDepartment } from './api/dashboardPayload';
export { buildDashboardViewModel } from './utils/dashboardViewModel';
export {
  buildDefaultPreferences,
  dashboardWidgetRegistry,
  resolveVisibleWidgets,
} from './utils/departmentDashboardModel';
export type {
  AttentionItem,
  AttentionTone,
  DashboardContext,
  DashboardData,
  DashboardDepartment,
  DashboardWidgetDefinition,
  DashboardWidgetPreference,
  DepartmentCode,
} from './types';
