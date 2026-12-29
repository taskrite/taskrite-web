import { field, text } from '@/lib/api/payload';
import type { DashboardContext, DashboardDepartment, DashboardLayout, DashboardWidgetPreference } from '../types';

/** Names and codes that companies use for a department, by department code. The first match wins. */
const DEPARTMENT_ALIASES: Array<{ code: string; exact?: string; parts: string[] }> = [
  { code: 'SOFTWARE', parts: ['SOFTWARE', 'DEVELOP', 'YAZILIM'] },
  { code: 'IT', exact: 'IT', parts: ['INFORMATION_TECHNOLOGY'] },
  { code: 'OPERATIONS', parts: ['OPERATION'] },
  { code: 'SALES', parts: ['SALE'] },
  { code: 'MARKETING', parts: ['MARKETING'] },
  { code: 'HR', exact: 'HR', parts: ['HUMAN_RESOURCE', 'INSAN_KAYNAK'] },
  { code: 'FINANCE', parts: ['FINANCE'] },
  { code: 'SUPPORT', parts: ['SUPPORT', 'DESTEK'] },
  { code: 'PRODUCT', parts: ['PRODUCT'] },
  { code: 'BUSINESS_ANALYSIS', parts: ['ANALYSIS'] },
  { code: 'ADMINISTRATION', parts: ['ADMIN'] },
];

function normalizeDepartmentCode(value: string): string {
  const normalized = value
    .trim()
    .toUpperCase()
    .replace(/&/g, 'AND')
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  if (!normalized) return 'GENERAL';
  const alias = DEPARTMENT_ALIASES.find(
    ({ exact, parts }) => normalized === exact || parts.some(part => normalized.includes(part)),
  );
  return alias?.code ?? normalized;
}

export function normalizeDashboardDepartment(raw: unknown, productId?: number): DashboardDepartment {
  const name = text(raw, ['name', 'Name', 'department', 'Department'], 'General').trim() || 'General';
  const code = normalizeDepartmentCode(text(raw, ['categoryCode', 'CategoryCode', 'code', 'Code'], 'GENERAL'));
  type Department = DashboardDepartment;

  return {
    id: (field(raw, 'id', 'Id', 'departmentId', 'DepartmentId') ?? null) as Department['id'],
    productId: (field(raw, 'productId', 'ProductId') ?? productId) as Department['productId'],
    name,
    code,
    categoryCode: (field(raw, 'categoryCode', 'CategoryCode') ?? code) as Department['categoryCode'],
    categoryName: (field(raw, 'categoryName', 'CategoryName') ?? name) as Department['categoryName'],
    dashboardTemplateKey: (field(raw, 'dashboardTemplateKey', 'DashboardTemplateKey') ??
      String(code).toLowerCase()) as Department['dashboardTemplateKey'],
    description: (field(raw, 'description', 'Description') ?? '') as Department['description'],
    isActive: (field(raw, 'isActive', 'IsActive') ?? true) as Department['isActive'],
    isPrimary: (field(raw, 'isPrimary', 'IsPrimary') ?? false) as Department['isPrimary'],
    userCount: (field(raw, 'userCount', 'UserCount') ?? 0) as Department['userCount'],
  };
}

function normalizeEligibleWidgets(raw: unknown): DashboardContext['eligibleWidgets'] {
  type Widget = NonNullable<DashboardContext['eligibleWidgets']>[number];
  const widgets: unknown[] = Array.isArray(raw) ? raw : [];
  return widgets
    .map(widget => ({
      key: text(widget, ['key', 'Key']).trim(),
      title: field(widget, 'title', 'Title') as Widget['title'],
      category: field(widget, 'category', 'Category') as Widget['category'],
      area: field(widget, 'area', 'Area') as Widget['area'],
      defaultSize: field(widget, 'defaultSize', 'DefaultSize') as Widget['defaultSize'],
      sortOrder: field(widget, 'sortOrder', 'SortOrder') as Widget['sortOrder'],
      requiredCapabilities: (field(widget, 'requiredCapabilities', 'RequiredCapabilities') ??
        []) as Widget['requiredCapabilities'],
      isRecommended: (field(widget, 'isRecommended', 'IsRecommended') ?? true) as Widget['isRecommended'],
    }))
    .filter(widget => widget.key.length > 0);
}

/** The context endpoint answers in either casing. */
export function normalizeDashboardContext(data: unknown, productId: number): DashboardContext {
  const active = field(data, 'activeDepartment', 'ActiveDepartment');
  const permissions = field(data, 'permissions', 'Permissions');
  const departments = field(data, 'departments', 'Departments');
  const categoryCode = field(active, 'categoryCode', 'CategoryCode');
  const activeDepartment = normalizeDashboardDepartment(
    {
      id: field(active, 'id', 'Id'),
      name: field(active, 'name', 'Name'),
      code: categoryCode,
      categoryCode,
      categoryName: field(active, 'categoryName', 'CategoryName'),
      dashboardTemplateKey: field(active, 'dashboardTemplateKey', 'DashboardTemplateKey'),
      isPrimary: field(active, 'isPrimary', 'IsPrimary'),
    },
    productId,
  );
  return {
    activeDepartment,
    // Only a complete answer proves access; the page shows nothing of a scope before that.
    authorizationConfirmed: Boolean(
      active && typeof active === 'object' && !Array.isArray(active) && Array.isArray(permissions),
    ),
    departments: Array.isArray(departments)
      ? departments.map(department => normalizeDashboardDepartment(department, productId))
      : [activeDepartment],
    position: (field(data, 'position', 'Position') ?? '') as DashboardContext['position'],
    isProductManager: (field(data, 'isProductManager', 'IsProductManager') ??
      false) as DashboardContext['isProductManager'],
    defaultLayout: field(data, 'defaultLayout', 'DefaultLayout') as DashboardContext['defaultLayout'],
    permissions: (permissions ?? []) as DashboardContext['permissions'],
    canCustomize: (field(data, 'canCustomize', 'CanCustomize') ?? false) as DashboardContext['canCustomize'],
    eligibleWidgets: normalizeEligibleWidgets(field(data, 'eligibleWidgets', 'EligibleWidgets')),
    layout: field(data, 'layout', 'Layout') as DashboardContext['layout'],
  };
}

// A stored layout may arrive wrapped ({ layout }) and in either casing.
type WireLayoutWidget = {
  key?: string;
  Key?: string;
  visible?: boolean;
  Visible?: boolean;
  x?: number;
  X?: number;
  y?: number;
  Y?: number;
  w?: number;
  W?: number;
  h?: number;
  H?: number;
};

function unwrapLayout(layout?: DashboardLayout | null): unknown {
  return field(layout, 'layout', 'Layout') ?? layout;
}

export function getLayoutVersion(layout?: DashboardLayout | null): number | undefined {
  const version = field(unwrapLayout(layout), 'version', 'Version');
  return typeof version === 'number' ? version : undefined;
}

function getLayoutWidgets(layout?: DashboardLayout | null): WireLayoutWidget[] {
  const widgets = field(unwrapLayout(layout), 'widgets', 'Widgets');
  return Array.isArray(widgets) ? widgets : [];
}

export function layoutToPreferences(layout?: DashboardLayout | null): DashboardWidgetPreference[] {
  return getLayoutWidgets(layout).map((widget, index) => ({
    widgetKey: (widget.key ?? widget.Key) as string,
    isVisible: (widget.visible ?? widget.Visible) as boolean,
    position: (widget.y ?? widget.Y ?? NaN) * 12 + (widget.x ?? widget.X ?? NaN) || index + 1,
    x: widget.x ?? widget.X,
    y: widget.y ?? widget.Y,
    w: widget.w ?? widget.W,
    h: widget.h ?? widget.H,
  }));
}

export function preferencesToLayout(
  preferences: DashboardWidgetPreference[],
  version: number,
  rowHeight: 48 | 64,
): DashboardLayout {
  return {
    version,
    rowHeight,
    widgets: preferences.map((preference, index) => ({
      key: preference.widgetKey,
      visible: preference.isVisible,
      x: preference.x ?? 0,
      y: preference.y ?? index * 3,
      w: preference.w ?? 6,
      h: preference.h ?? 3,
    })),
  };
}
