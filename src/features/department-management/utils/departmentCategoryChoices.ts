import type { Department, DepartmentCategory } from '../types';
import { departmentCategoryLabel } from './departmentCategory';

type StandardCategory = Required<Pick<DepartmentCategory, 'code' | 'name' | 'description' | 'dashboardTemplateKey'>>;

const STANDARD_CATEGORIES: readonly StandardCategory[] = [
  { code: 'GENERAL', name: 'General', description: 'Default shared workspace', dashboardTemplateKey: 'general' },
  { code: 'IT', name: 'IT', description: 'Technology and internal systems', dashboardTemplateKey: 'it' },
  {
    code: 'OPERATION',
    name: 'Operation',
    description: 'Operational delivery and service flow',
    dashboardTemplateKey: 'operation',
  },
  { code: 'SALES', name: 'Sales', description: 'Sales pipeline and customer handoff', dashboardTemplateKey: 'sales' },
  {
    code: 'SUPPORT',
    name: 'Support',
    description: 'Support requests and customer service',
    dashboardTemplateKey: 'support',
  },
  { code: 'FINANCE', name: 'Finance', description: 'Finance and billing operations', dashboardTemplateKey: 'finance' },
  { code: 'HR', name: 'HR', description: 'People operations and team support', dashboardTemplateKey: 'hr' },
  {
    code: 'MARKETING',
    name: 'Marketing',
    description: 'Marketing campaigns and growth',
    dashboardTemplateKey: 'marketing',
  },
  { code: 'LEGAL', name: 'Legal', description: 'Legal review and compliance', dashboardTemplateKey: 'legal' },
];

// Select values for categories that do not exist in this product yet: a standard category is created on save,
// and "new" lets the manager name their own. A fresh workspace has no categories, so without this nobody could
// create the first department (and support tickets need a target department).
export const NEW_CATEGORY_VALUE = '__new__';
export const standardCategoryValue = (code: string) => `fixed:${code}`;

const sameText = (a: string | null | undefined, b: string | null | undefined) =>
  (a || '').toLowerCase() === (b || '').toLowerCase();

/**
 * Without the category table the API can neither store new categories nor categorise departments; it then returns
 * its built-in categories with negative ids and the form offers only those.
 */
export const canStoreCategories = (categories: DepartmentCategory[]) => !categories.some(category => category.id < 0);

/** The standard categories; those that do not exist in the product yet have a negative id. */
function standardCategoryChoices(categories: DepartmentCategory[]): DepartmentCategory[] {
  if (!canStoreCategories(categories)) return [];
  return STANDARD_CATEGORIES.map((standard, index) => {
    const existing = categories.find(
      category =>
        category.code?.toLowerCase() === standard.code.toLowerCase() ||
        category.name?.toLowerCase() === standard.name.toLowerCase(),
    );
    return {
      id: existing?.id ?? -(index + 1),
      productId: existing?.productId ?? null,
      code: existing?.code || standard.code,
      name: existing?.name || standard.name,
      description: existing?.description || standard.description,
      dashboardTemplateKey: existing?.dashboardTemplateKey || standard.dashboardTemplateKey,
      isSystem: existing?.isSystem ?? true,
    };
  });
}

/** Standard categories that would be created on save. */
export const missingStandardCategories = (categories: DepartmentCategory[]) =>
  standardCategoryChoices(categories).filter(category => category.id < 0);

export function defaultCategoryValue(categories: DepartmentCategory[]): string {
  if (categories[0]?.id) return String(categories[0].id);
  return canStoreCategories(categories) ? standardCategoryValue(STANDARD_CATEGORIES[0].code) : '';
}

/** Select value of a department's category; empty when it matches none. */
export function departmentCategoryValue(department: Department, categories: DepartmentCategory[]): string {
  const matchesText = (category: DepartmentCategory) =>
    sameText(category.code, department.categoryCode) || sameText(category.name, department.categoryName);
  const existing = categories.find(category => category.id === department.categoryId || matchesText(category));
  if (existing) return String(existing.id);
  const standard = standardCategoryChoices(categories).find(
    category =>
      (department.categoryId != null && category.id > 0 && category.id === department.categoryId) ||
      matchesText(category),
  );
  if (!standard) return '';
  return standard.id > 0 ? String(standard.id) : standardCategoryValue(standard.code);
}

/** Category behind a select value; null for "new" and for an empty selection. */
export const findCategoryChoice = (value: string, categories: DepartmentCategory[]): DepartmentCategory | null =>
  categories.find(category => String(category.id) === value) ??
  missingStandardCategories(categories).find(category => standardCategoryValue(category.code) === value) ??
  null;

/** Translated name for the known category codes, otherwise the stored name (codes such as BUSINESS_ANALYSIS are not labels). */
export function categoryOptionLabel(category: DepartmentCategory, locale: string) {
  const label = departmentCategoryLabel(category.code, locale);
  return label && label !== category.code ? label : category.name || category.code;
}
