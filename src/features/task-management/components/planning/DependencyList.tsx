import { translate } from '@/i18n';
import type { TaskDependencyItem } from '../../api/taskPlanningApi';
import { localizeDefaultColumnLabel } from '../../utils/board/columnLabels';
import { TASK_TYPE_ICONS } from '../../utils/planning/taskPlanning';
import { taskKey } from '../../utils/taskKey';

export function DependencyList({
  title,
  items,
  locale,
  productId,
  onRemove,
  busy,
  removeLabelKey = 'taskPlanning.removeDependency',
}: {
  title: string;
  productId?: number | null;
  items: TaskDependencyItem[];
  locale: string;
  onRemove?: (id: number) => void;
  busy: boolean;
  removeLabelKey?: string;
}) {
  return (
    <div className="min-w-0">
      <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">{title}</h3>
      <ul className="space-y-1">
        {items.map(item => (
          <li
            key={item.id}
            className="flex items-center gap-2 rounded-md border border-slate-200 px-2 py-1.5 text-xs dark:border-slate-700"
          >
            <span aria-hidden="true">{TASK_TYPE_ICONS[item.taskType] ?? TASK_TYPE_ICONS.task}</span>
            <span
              className={`min-w-0 flex-1 truncate ${item.isDone ? 'text-slate-400 line-through' : 'text-slate-800 dark:text-slate-200'}`}
              title={item.title}
            >
              {taskKey(item.id, productId)} · {item.title}
            </span>
            <span className="shrink-0 text-[11px] text-slate-500 dark:text-slate-400">
              {localizeDefaultColumnLabel(item.columnLabel ?? item.columnStatus, locale)}
            </span>
            {onRemove && (
              <button
                type="button"
                disabled={busy}
                onClick={() => onRemove(item.id)}
                aria-label={translate(locale, removeLabelKey, { title: item.title })}
                className="shrink-0 rounded px-1 text-slate-400 hover:bg-slate-100 hover:text-rose-600 dark:hover:bg-slate-800"
              >
                ✕
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
