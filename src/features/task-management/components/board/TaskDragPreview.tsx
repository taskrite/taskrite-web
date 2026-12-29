import type { Task } from '../../types';
import { priorityDotClass } from '../../utils/planning/taskPlanning';
import { taskAssigneeLabel } from '../../utils/taskAssignee';

type TaskDragPreviewProps = {
  locale: string;
  task: Task;
  mousePos: { x: number; y: number };
};

/** The card that follows the pointer while a task is dragged. */
export function TaskDragPreview({ task, mousePos, locale }: TaskDragPreviewProps) {
  return (
    <div
      className="fixed pointer-events-none z-40 w-64 rotate-1 px-3 py-2.5 rounded-lg shadow-2xl ring-1 bg-white ring-blue-200/80 shadow-slate-300/50 dark:bg-slate-800 dark:ring-blue-500/30 dark:shadow-black/25"
      style={{
        left: `${mousePos.x - 120}px`,
        top: `${mousePos.y - 40}px`,
        transition: 'none',
      }}
    >
      <div className="flex items-start gap-2 mb-1.5">
        <div
          className={`w-1.5 h-full min-h-[16px] rounded-full flex-shrink-0 mt-0.5 ${priorityDotClass(task.priority)}`}
        />
        <h4 className="font-semibold text-xs line-clamp-2 leading-snug text-tr-text-primary">{task.title}</h4>
      </div>
      <p className="ml-3.5 truncate text-xs text-tr-text-tertiary">{taskAssigneeLabel(task, locale)}</p>
    </div>
  );
}
