import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import type { AuditLogCopy } from '../../utils/auditLogCopy';

type Theme = 'light' | 'dark';

const PAGE_SIZE_OPTIONS = [25, 50, 100];

export function AuditPagination({
  page,
  pageSize,
  totalCount,
  totalPages,
  onPageChange,
  onPageSizeChange,
  copy,
  theme,
}: {
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
  copy: AuditLogCopy;
  theme: Theme;
}) {
  const workspace = getWorkspaceStyles(theme);
  const start = totalCount === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = Math.min(totalCount, page * pageSize);

  return (
    <div
      className={`flex flex-col gap-3 rounded-[16px] border px-4 py-3 sm:flex-row sm:items-center sm:justify-between ${workspace.surfaceSoft}`}
    >
      <div role="status" className={`text-sm ${workspace.textSecondary}`}>
        {copy.range(start, end, totalCount)}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <label className={`flex items-center gap-2 text-xs ${workspace.textSecondary}`}>
          {copy.pageSize}
          <select
            value={pageSize}
            onChange={event => onPageSizeChange(Number(event.target.value))}
            className={`h-8 rounded-lg border px-2 text-xs outline-none ${workspace.input}`}
          >
            {PAGE_SIZE_OPTIONS.map(size => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(Math.max(1, page - 1))}
          className={`h-8 rounded-lg border px-3 text-xs font-semibold disabled:opacity-40 ${workspace.buttonSecondary}`}
        >
          {copy.previous}
        </button>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(Math.min(totalPages, page + 1))}
          className={`h-8 rounded-lg border px-3 text-xs font-semibold disabled:opacity-40 ${workspace.buttonSecondary}`}
        >
          {copy.next}
        </button>
      </div>
    </div>
  );
}
