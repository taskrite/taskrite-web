import { translate } from '@/i18n';
import type { TaskItem } from '../../api/taskData';
import { taskKey } from '../../utils/taskKey';

/** How the picked task is linked: it blocks this task, this task blocks it, or the two are only related. */
export type LinkKind = 'blockedBy' | 'blocks' | 'relatesTo';
const pickerPlaceholderKey: Record<LinkKind, string> = {
  blockedBy: 'taskPlanning.blockerPlaceholder',
  blocks: 'taskPlanning.blockedTaskPlaceholder',
  relatesTo: 'taskPlanning.relatedTaskPlaceholder',
};

type AddDependencyFormProps = {
  taskId: number;
  productId?: number | null;
  locale: string;
  busy: boolean;
  loadingCandidates: boolean;
  candidates: TaskItem[];
  kind: LinkKind;
  onKindChange: (kind: LinkKind) => void;
  pickedId: string;
  onPick: (taskId: string) => void;
  onSubmit: (kind: LinkKind, otherTaskId: number) => void;
  onCancel: () => void;
};

export function AddDependencyForm({
  taskId,
  productId,
  locale,
  busy,
  loadingCandidates,
  candidates,
  kind,
  onKindChange,
  pickedId,
  onPick,
  onSubmit,
  onCancel,
}: AddDependencyFormProps) {
  return (
    <form
      className="flex flex-wrap items-center gap-2"
      onSubmit={event => {
        event.preventDefault();
        if (pickedId) onSubmit(kind, Number(pickedId));
      }}
    >
      <label className="sr-only" htmlFor={`dependency-kind-${taskId}`}>
        {translate(locale, 'taskPlanning.dependencyKind')}
      </label>
      <select
        id={`dependency-kind-${taskId}`}
        value={kind}
        disabled={busy}
        onChange={event => onKindChange(event.target.value as LinkKind)}
        className="tr-select rounded-md border border-tr-border bg-tr-surface px-2 py-1.5 pr-8 text-xs text-tr-text-primary"
      >
        <option value="blockedBy">{translate(locale, 'taskPlanning.kindBlockedBy')}</option>
        <option value="blocks">{translate(locale, 'taskPlanning.kindBlocks')}</option>
        <option value="relatesTo">{translate(locale, 'taskPlanning.kindRelatesTo')}</option>
      </select>
      <label className="sr-only" htmlFor={`blocker-${taskId}`}>
        {translate(locale, pickerPlaceholderKey[kind])}
      </label>
      <select
        id={`blocker-${taskId}`}
        value={pickedId}
        disabled={busy || loadingCandidates}
        onChange={event => onPick(event.target.value)}
        className="tr-select min-w-0 flex-1 rounded-md border border-tr-border bg-tr-surface px-2 py-1.5 text-xs text-tr-text-primary"
      >
        <option value="">
          {loadingCandidates
            ? translate(locale, 'taskPlanning.loading')
            : translate(locale, pickerPlaceholderKey[kind])}
        </option>
        {candidates.map(task => (
          <option key={task.id} value={task.id}>
            {taskKey(task.id, productId)} · {task.title}
          </option>
        ))}
      </select>
      <button type="submit" disabled={busy || !pickedId} className="task-primary-button">
        {translate(locale, 'taskPlanning.addDependency')}
      </button>
      <button
        type="button"
        disabled={busy}
        onClick={onCancel}
        className="rounded-md px-2 py-1.5 text-xs font-semibold text-tr-text-secondary hover:bg-tr-surface-hover"
      >
        {translate(locale, 'taskManagement.cancel')}
      </button>
    </form>
  );
}
