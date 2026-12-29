import { translate, translateFor } from '@/i18n';

// Includes the API's built-in fallback codes (software, operations, product, business_analysis, administration).
const KNOWN = [
  'general',
  'it',
  'operation',
  'operations',
  'sales',
  'support',
  'finance',
  'hr',
  'marketing',
  'legal',
  'software',
  'product',
  'business_analysis',
  'administration',
] as const;

/** The default "General" category says nothing about a department, so cards leave it out. */
export function isMeaningfulDepartmentCategory(value: string | null | undefined): boolean {
  const key = (value ?? '').trim().toLowerCase();
  return key !== '' && key !== 'general';
}

/**
 * Department categories are stored with English codes/names ("GENERAL", "General"). Shown to people they use the
 * interface language; unknown, custom categories are displayed as stored.
 */
export function departmentCategoryLabel(value: string | null | undefined, locale: string | boolean): string {
  const raw = (value ?? '').trim();
  const key = raw.toLowerCase();
  if (!(KNOWN as readonly string[]).includes(key)) return raw;
  const messageKey = `ui.departmentCategories.${key}`;
  return typeof locale === 'boolean' ? translateFor(locale, messageKey) : translate(locale, messageKey);
}
