import { BACKLOG_READINESS_FILTERS, type BacklogReadinessFilter } from './backlogReadiness';

export type BacklogTab = 'backlog' | 'sprints' | 'epics' | 'timeline' | 'insights';
export type BacklogSort = 'manual' | 'dueDate' | 'priority' | 'storyPoints';

export type BacklogQueryState = {
  tab: BacklogTab;
  search: string;
  priority: 'all' | 'critical' | 'high' | 'medium' | 'low';
  status: 'all' | 'open' | 'done' | 'blocked';
  assignee: 'all' | 'assigned' | 'unassigned';
  readiness: BacklogReadinessFilter;
  sort: BacklogSort;
  section: string;
};

const valid = <T extends string>(value: string | null, choices: readonly T[], fallback: T): T =>
  choices.includes(value as T) ? (value as T) : fallback;

export function readBacklogQuery(search: string): BacklogQueryState {
  const params = new URLSearchParams(search);
  const section = params.get('section') || 'backlog';
  return {
    tab: valid(params.get('tab'), ['backlog', 'sprints', 'epics', 'timeline', 'insights'], 'backlog'),
    search: (params.get('q') || '').slice(0, 200),
    priority: valid(params.get('priority'), ['all', 'critical', 'high', 'medium', 'low'], 'all'),
    status: valid(params.get('status'), ['all', 'open', 'done', 'blocked'], 'all'),
    assignee: valid(params.get('assignee'), ['all', 'assigned', 'unassigned'], 'all'),
    readiness: valid(params.get('readiness'), BACKLOG_READINESS_FILTERS, 'all'),
    sort: valid(params.get('sort'), ['manual', 'dueDate', 'priority', 'storyPoints'], 'manual'),
    section: section === 'backlog' || /^sprint-[1-9]\d*$/.test(section) ? section : 'backlog',
  };
}

export const DEFAULT_BACKLOG_FILTERS = {
  search: '',
  priority: 'all',
  status: 'all',
  assignee: 'all',
  readiness: 'all',
  sort: 'manual',
} as const satisfies Partial<BacklogQueryState>;

const { search: DEFAULT_SEARCH, ...DEFAULT_CHOICES } = DEFAULT_BACKLOG_FILTERS;
/** Values left out of the URL, by query key. */
const QUERY_DEFAULTS: Record<string, string> = {
  ...DEFAULT_CHOICES,
  q: DEFAULT_SEARCH,
  tab: 'backlog',
  section: 'backlog',
};

/** The URL parameter that stores a view field. */
export const backlogQueryKey = (field: keyof BacklogQueryState) => (field === 'search' ? 'q' : field);

export function updateBacklogQuery(search: string, key: string, value: string): string {
  const params = new URLSearchParams(search);
  if (value === QUERY_DEFAULTS[key]) params.delete(key);
  else params.set(key, value);
  return params.toString();
}

/** Drops the whole filter bar from the URL; tab, section and unrelated parameters stay. */
export function clearBacklogFilterQuery(search: string): string {
  const params = new URLSearchParams(search);
  for (const field of Object.keys(DEFAULT_BACKLOG_FILTERS) as Array<keyof typeof DEFAULT_BACKLOG_FILTERS>)
    params.delete(backlogQueryKey(field));
  return params.toString();
}

/** The task whose detail is open on top of the backlog, if any. */
export function readBacklogTaskId(search: string): number | null {
  const value = Number(new URLSearchParams(search).get('backlogTaskId'));
  return Number.isInteger(value) && value > 0 ? value : null;
}

export type BacklogTransientState = {
  productId: number;
  expandedSections: Record<string, boolean>;
  groupPages: Record<string, number>;
  scrollTop: number;
};

export function readBacklogTransient(raw: string | null, productId: number): BacklogTransientState | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw);
    if (value.productId !== productId || !value.expandedSections || !value.groupPages) return null;
    const expandedSections = Object.fromEntries(
      Object.entries(value.expandedSections).filter(
        ([key, open]) => (key === 'backlog' || /^sprint-[1-9]\d*$/.test(key)) && typeof open === 'boolean',
      ),
    ) as Record<string, boolean>;
    const groupPages = Object.fromEntries(
      Object.entries(value.groupPages).filter(
        ([key, page]) =>
          (key === 'backlog' || /^sprint-[1-9]\d*$/.test(key)) &&
          Number.isInteger(page) &&
          (page as number) >= 1 &&
          (page as number) <= 100,
      ),
    ) as Record<string, number>;
    return {
      productId,
      expandedSections,
      groupPages,
      scrollTop: Number.isFinite(value.scrollTop) ? Math.max(0, value.scrollTop) : 0,
    };
  } catch {
    return null;
  }
}

export function mergeBacklogPages<T extends { id: number }>(pages: T[][]): T[] {
  const seen = new Set<number>();
  return pages.flat().filter(item => {
    if (seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
}
