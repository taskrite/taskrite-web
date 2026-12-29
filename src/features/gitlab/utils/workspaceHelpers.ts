// Pure helpers for the GitLab workspace: status tones and labels, date formatting, task matching and
// route parsing. No React or network access, so they can be unit-tested on their own.
import { matchPath } from 'react-router-dom';
import { getDateLocale } from '@/lib/format/localeFormatting';
import { translate } from '@/i18n';
import { countLabel } from '@/lib/format/countLabel';
import { productIdForKey } from '@/lib/format/productKeys';
import type { TaskItem } from '@/features/task-management';
import { isMergeReady } from './workspaceModel';
import type {
  DeveloperSection,
  GitLabConfig,
  MergeRequestItem,
  MergeRequestTab,
  RelatedTaskMatch,
  StatusTone,
} from '../types';

export function getConfigLabel(config: GitLabConfig) {
  return config.projectName || config.projectId;
}

/** Readable label for a raw GitLab state ("opened", "success", "not_approved"); undefined when not a known state. */
export function gitLabStatusText(locale: string, value?: string | null): string | undefined {
  if (!value) return undefined;
  const key = `gitlabStatus.${value.toLowerCase()}`;
  const label = translate(locale, key);
  return label === key ? undefined : label;
}

export function approvalsPendingText(locale: string, count: number) {
  return countLabel(count, locale, { one: 'approval pending', other: 'approvals pending', tr: 'onay bekleniyor' });
}

/** Wording for the approval state; a dash while GitLab did not report it. */
export function approvalsText(
  item: Pick<MergeRequestItem, 'approvalsLeft'>,
  text: { complete: string; pending: string },
) {
  if (item.approvalsLeft == null) return '—';
  return item.approvalsLeft <= 0 ? text.complete : text.pending;
}

export function getPipelineTone(status?: string | null): StatusTone {
  const normalized = String(status || '').toLowerCase();
  if (['success', 'passed'].includes(normalized)) return 'success';
  if (['failed', 'canceled', 'cancelled'].includes(normalized)) return 'danger';
  if (['running', 'pending'].includes(normalized)) return 'warning';
  if (['manual', 'created'].includes(normalized)) return 'info';
  return 'neutral';
}

export function getMergeTone(item: MergeRequestItem): StatusTone {
  if (item.hasConflicts) return 'danger';
  if (item.state === 'merged') return 'success';
  if (item.draft) return 'warning';
  if (
    String(item.detailedMergeStatus || item.mergeStatus || '')
      .toLowerCase()
      .includes('can_be_merged')
  )
    return 'success';
  return item.state === 'opened' ? 'info' : 'neutral';
}

export function getReviewTone(item: MergeRequestItem): StatusTone {
  if ((item.approvalsLeft ?? 0) <= 0 && ((item.approvalCount ?? 0) > 0 || item.approvedByCurrentUser)) return 'success';
  if (item.blockingDiscussionsResolved === false) return 'warning';
  return item.state === 'opened' ? 'info' : 'neutral';
}

export function formatDateTime(value?: string | null, locale: 'tr' | 'en' = 'en') {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(getDateLocale(locale), {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

export function formatRelativeDate(value?: string | null, locale: 'tr' | 'en' = 'en') {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const diffMs = Date.now() - date.getTime();
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  if (diffHours < 1) return translate(locale, 'ui.gitLabWorkspace.updatedJustNow');
  if (diffHours < 24) return translate(locale, 'auto.gitlab_hoursAgo', { count: diffHours });
  const diffDays = Math.floor(diffHours / 24);
  return translate(locale, 'auto.gitlab_daysAgo', { count: diffDays });
}

const FILE_TYPE_LABELS = new Map([
  ['ts', 'TS'],
  ['tsx', 'TS'],
  ['cs', 'CS'],
  ['json', 'JSON'],
  ['css', 'CSS'],
  ['scss', 'CSS'],
  ['sql', 'SQL'],
  ['png', 'IMG'],
  ['jpg', 'IMG'],
  ['jpeg', 'IMG'],
  ['webp', 'IMG'],
  ['svg', 'SVG'],
  ['md', 'MD'],
]);

export function getFileTypeLabel(extension: string) {
  return FILE_TYPE_LABELS.get(extension) ?? (extension ? extension.slice(0, 4).toUpperCase() : 'FILE');
}

export function inferTaskMatch(item: MergeRequestItem, tasks: TaskItem[]): RelatedTaskMatch {
  if (tasks.length === 0) return { task: null, confidence: 'none' };

  const signals = [item.sourceBranch, item.title, item.description].filter(Boolean).join(' ');

  const branchMatch = tasks.find(task => task.branchName && item.sourceBranch === task.branchName);
  if (branchMatch) {
    return { task: branchMatch, confidence: 'high' };
  }

  // Product task keys (AM-12, mob-3) in the branch, title or description are an explicit reference.
  for (const match of signals.matchAll(/\b([A-Za-z][A-Za-z0-9]{1,9})-(\d{1,10})\b/g)) {
    const productId = productIdForKey(match[1]);
    const id = Number(match[2]);
    const keyed =
      productId == null
        ? undefined
        : tasks.find(task => task.id === id && (task.productId == null || Number(task.productId) === productId));
    if (keyed) return { task: keyed, confidence: 'high' };
  }

  const idMatches = Array.from(signals.matchAll(/(?:task|tsk)[-_ #]?(\d{1,6})/gi)).map(match => Number(match[1]));
  const matchedById = tasks.find(task => idMatches.includes(task.id));
  if (matchedById) {
    return { task: matchedById, confidence: 'low' };
  }

  const normalizedSignals = signals.toLowerCase();
  const matchedByTitle = tasks.find(task => task.title && normalizedSignals.includes(task.title.toLowerCase()));
  if (matchedByTitle) {
    return { task: matchedByTitle, confidence: 'medium' };
  }

  return { task: null, confidence: 'none' };
}

export function getDeveloperRoute(pathname: string): {
  section: DeveloperSection;
  mode: MergeRequestTab;
  selected?: { configId: number; iid: number };
} {
  const path = pathname.toLowerCase();
  const requestKey = matchPath('/crm/gitlab/merge-requests/:requestKey', pathname)?.params.requestKey;
  const requestIds = requestKey?.match(/^(\d+)-(\d+)$/);
  if (requestIds) {
    return {
      section: 'merge-requests',
      mode: 'list',
      selected: { configId: Number(requestIds[1]), iid: Number(requestIds[2]) },
    };
  }
  if (path.endsWith('/merge-requests/new')) return { section: 'merge-requests', mode: 'new' };
  if (path.includes('/reviews')) return { section: 'reviews', mode: 'list' };
  if (path.includes('/pipelines')) return { section: 'pipelines', mode: 'list' };
  if (path.includes('/repositories')) return { section: 'repositories', mode: 'list' };
  if (path.includes('/merge-requests')) return { section: 'merge-requests', mode: 'list' };
  return { section: 'overview', mode: 'list' };
}

export function getReadiness(item: MergeRequestItem) {
  const pipelineTone = getPipelineTone(item.pipelineStatus);
  if (item.state === 'merged') return { label: 'Merged', tone: 'success' as const };
  if (item.state === 'closed') return { label: 'Closed', tone: 'neutral' as const };
  if (item.draft) return { label: 'Draft', tone: 'warning' as const };
  if (item.hasConflicts) return { label: 'Conflicts', tone: 'danger' as const };
  if (item.blockingDiscussionsResolved === false) return { label: 'Discussions', tone: 'warning' as const };
  if (pipelineTone === 'danger') return { label: 'Pipeline failed', tone: 'danger' as const };
  if (pipelineTone === 'warning') return { label: 'Pipeline running', tone: 'warning' as const };
  if ((item.approvalsLeft ?? 0) > 0) return { label: 'Needs approval', tone: 'warning' as const };
  if (isMergeReady(item)) return { label: 'Ready', tone: 'success' as const };
  return { label: 'Checking', tone: 'info' as const };
}
