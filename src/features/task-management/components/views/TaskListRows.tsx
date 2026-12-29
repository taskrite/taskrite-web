import { getT, type Locale } from '@/i18n';
import type { GroupTotals, TaskListGroup } from '../../utils/taskListRows';

type ToggleRowProps = { columnSpan: number; locale: Locale; onToggle: () => void };

export function GroupHeaderRow({
  group,
  totals,
  open,
  columnSpan,
  locale,
  onToggle,
}: ToggleRowProps & { group: TaskListGroup; totals: GroupTotals; open: boolean }) {
  const t = getT(locale);
  return (
    <tr className="task-list-group-row">
      <th scope="rowgroup" colSpan={columnSpan}>
        <button type="button" className="task-list-group-toggle" aria-expanded={open} onClick={onToggle}>
          <svg
            aria-hidden="true"
            width="12"
            height="12"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            className="task-list-group-chevron"
          >
            <path d="M9 6l6 6-6 6" />
          </svg>
          {(group.color || group.priority) && (
            <span
              aria-hidden="true"
              className="task-list-group-dot"
              data-priority={group.priority}
              style={group.color ? { background: group.color } : undefined}
            />
          )}
          <strong>{group.label}</strong>
          <span className="task-list-group-count">
            {t('taskWorkspace.listPaging.groupSummary', { count: totals.count, points: totals.points })}
          </span>
        </button>
      </th>
    </tr>
  );
}

export function ShowMoreRow({
  hidden,
  expanded,
  columnSpan,
  locale,
  onToggle,
}: ToggleRowProps & { hidden: number; expanded: boolean }) {
  const t = getT(locale);
  return (
    <tr className="task-list-more-row">
      <td colSpan={columnSpan}>
        <button type="button" aria-expanded={expanded} onClick={onToggle}>
          {expanded
            ? t('taskWorkspace.listPaging.showFewer')
            : t('taskWorkspace.listPaging.showMore', { count: hidden })}
        </button>
      </td>
    </tr>
  );
}
