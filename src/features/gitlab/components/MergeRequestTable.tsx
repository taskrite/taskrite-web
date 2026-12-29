import { translate, type Locale } from '@/i18n';
import { useWorkspaceView } from '../hooks/useWorkspaceView';
import { mergeRequestKey } from '../utils/mergeRequestQueue';
import {
  approvalsPendingText,
  formatDateTime,
  formatRelativeDate,
  getMergeTone,
  getPipelineTone,
} from '../utils/workspaceHelpers';
import type { MergeRequestDetailTab, MergeRequestItem } from '../types';
import { AvatarPill, StatusBadge } from './WorkspacePrimitives';

const PAGE_SIZE = 25;
const COLUMN_KEYS = [
  'mergeRequest',
  'repository',
  'branches',
  'author',
  'review',
  'pipeline',
  'updated',
  'actions',
] as const;

type MergeRequestTableProps = {
  items: MergeRequestItem[];
  page: number;
  onPageChange: (page: number) => void;
  onOpen: (item: MergeRequestItem, tab?: MergeRequestDetailTab) => void;
};

export function MergeRequestTable({ items, page, onPageChange, onOpen }: MergeRequestTableProps) {
  const { t } = useWorkspaceView();
  return (
    <div className="overflow-x-auto rounded-md border border-slate-200 dark:border-slate-800">
      <table className="gl-queue" role="table">
        <thead>
          <tr role="row">
            {COLUMN_KEYS.map(key => (
              <th key={key} role="columnheader" scope="col">
                {t(`gitlabWorkspace.${key}`)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {items.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map(item => (
            <MergeRequestRow key={mergeRequestKey(item)} item={item} onOpen={onOpen} />
          ))}
        </tbody>
      </table>
      <div className="flex items-center justify-between gap-3 border-t border-slate-200 px-4 py-3 dark:border-slate-800">
        <span className="text-xs">
          {page} / {Math.max(1, Math.ceil(items.length / PAGE_SIZE))}
        </span>
        <div className="flex gap-3">
          <button type="button" disabled={page === 1} onClick={() => onPageChange(page - 1)}>
            {t('gitlabWorkspace.previous')}
          </button>
          <button type="button" disabled={page * PAGE_SIZE >= items.length} onClick={() => onPageChange(page + 1)}>
            {t('gitlabWorkspace.next')}
          </button>
        </div>
      </div>
    </div>
  );
}

function reviewText(item: MergeRequestItem, locale: Locale) {
  if (item.approvalsLeft == null) return '—';
  if (item.approvalsLeft === 0) return translate(locale, 'gitlabWorkspace.approvalsComplete');
  return approvalsPendingText(locale, item.approvalsLeft);
}

function MergeRequestRow({ item, onOpen }: { item: MergeRequestItem; onOpen: MergeRequestTableProps['onOpen'] }) {
  const { locale, t, workspace } = useWorkspaceView();
  const author = item.authorName || item.authorUsername;
  const updatedAt = item.updatedAt || item.createdAt;
  // The label is shown next to the value on narrow screens, where the rows become cards.
  const cell = (key: (typeof COLUMN_KEYS)[number]) => ({
    role: 'cell' as const,
    'data-label': t(`gitlabWorkspace.${key}`),
  });
  return (
    <tr role="row">
      <td {...cell('mergeRequest')}>
        <button type="button" className="gl-title" onClick={() => onOpen(item)}>
          {item.title}
        </button>
        <small>
          !{item.iid} · <StatusBadge label={item.state} tone={getMergeTone(item)} />
        </small>
      </td>
      <td {...cell('repository')}>{item.projectName || item.projectId}</td>
      <td {...cell('branches')}>
        <div className="max-w-[220px] break-all font-mono text-xs">
          {item.sourceBranch || '—'}
          <span className="px-2">→</span>
          {item.targetBranch || '—'}
        </div>
      </td>
      <td {...cell('author')}>
        <div className="flex items-center gap-2">
          <AvatarPill name={author} src={item.authorAvatarUrl} />
          <span>{author || '—'}</span>
        </div>
      </td>
      <td {...cell('review')}>{reviewText(item, locale)}</td>
      <td {...cell('pipeline')}>
        <StatusBadge
          label={item.pipelineStatus || translate(locale, 'gitlabWorkspace.text179')}
          tone={getPipelineTone(item.pipelineStatus)}
        />
      </td>
      <td {...cell('updated')} className="whitespace-nowrap">
        <time title={formatDateTime(updatedAt, locale)}>{formatRelativeDate(updatedAt, locale)}</time>
      </td>
      <td {...cell('actions')}>
        <button
          type="button"
          onClick={() => onOpen(item, 'changes')}
          className={`rounded-md border px-3 py-2 text-xs font-semibold ${workspace.buttonSecondary}`}
        >
          {t('gitlabWorkspace.inspect')}
        </button>
      </td>
    </tr>
  );
}
