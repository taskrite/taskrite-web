import type { Translate, WorkCategory } from '../types';

/** In the order of legends, menus and category mixes. */
export const CLOCKWORK_CATEGORIES: WorkCategory[] = ['development', 'design', 'testing', 'documentation', 'meeting'];

export type ClockworkUserFilterOption = {
  userId: number;
  name: string;
  avatarUrl?: string | null;
  profileImageUrl?: string | null;
  roleName?: string;
};

export type ClockworkCategoryOption = {
  value: WorkCategory;
  label: string;
};

export const buildClockworkCategories = (t: Translate): ClockworkCategoryOption[] =>
  CLOCKWORK_CATEGORIES.map(value => ({ value, label: t(`clockwork.categories.${value}`) }));

const CATEGORY_CHIP_CLASS: Partial<Record<string, string>> = {
  development:
    'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800/90 dark:text-slate-200 dark:border-slate-700/80',
  design:
    'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-500/10 dark:text-violet-300 dark:border-violet-500/20',
  testing:
    'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:border-amber-500/20',
  documentation:
    'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:border-emerald-500/20',
};
const OTHER_CATEGORY_CHIP_CLASS =
  'bg-pink-50 text-pink-700 border-pink-200 dark:bg-pink-500/10 dark:text-pink-300 dark:border-pink-500/20';

/** Colours of a category chip. */
export const categoryChipClass = (category: WorkCategory) => CATEGORY_CHIP_CLASS[category] ?? OTHER_CATEGORY_CHIP_CLASS;
