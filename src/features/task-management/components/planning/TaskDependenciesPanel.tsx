import React from 'react';
import { translate } from '@/i18n';
import {
  addTaskDependency,
  addTaskRelation,
  getTaskDependencies,
  removeTaskDependency,
  removeTaskRelation,
  type TaskDependencies,
} from '../../api/taskPlanningApi';
import type { TaskDetailDrawerProps } from '../detail/TaskDetailDrawer';
import { AddDependencyForm, type LinkKind } from './AddDependencyForm';
import { DependencyList } from './DependencyList';
import { useProductTasks } from './useProductTasks';

export function TaskDependenciesPanel({
  selectedTask,
  locale,
  canEdit,
}: {
  selectedTask: TaskDetailDrawerProps['selectedTask'];
  locale: string;
  canEdit: boolean;
}) {
  const [dependencies, setDependencies] = React.useState<TaskDependencies | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [picking, setPicking] = React.useState('');
  // Which link the picked task gets: it blocks this task, this task blocks it, or the two are only related.
  const [kind, setKind] = React.useState<LinkKind>('blockedBy');
  const [busy, setBusy] = React.useState(false);
  const [adding, setAdding] = React.useState(false);
  React.useEffect(() => {
    setAdding(false);
  }, [selectedTask.id]);
  const productTasks = useProductTasks(canEdit ? selectedTask.productId : undefined);
  React.useEffect(() => {
    const controller = new AbortController();
    setDependencies(null);
    setError(null);
    getTaskDependencies(selectedTask.id, controller.signal)
      .then(setDependencies)
      .catch(() => {
        if (!controller.signal.aborted) setError(translate(locale, 'taskPlanning.dependenciesFailed'));
      });
    return () => controller.abort();
  }, [selectedTask.id, locale]);
  const run = async (action: () => Promise<TaskDependencies>) => {
    setBusy(true);
    setError(null);
    try {
      setDependencies(await action());
      setPicking('');
      setAdding(false);
    } catch (caught) {
      setError(
        caught instanceof Error && caught.message
          ? caught.message
          : translate(locale, 'taskPlanning.dependenciesFailed'),
      );
    } finally {
      setBusy(false);
    }
  };
  // A "blocks" link is stored on the other task, so this task's view is reloaded afterwards.
  const onOtherTask = (change: () => Promise<unknown>) => async () => {
    await change();
    return getTaskDependencies(selectedTask.id);
  };
  const addLink = (linkKind: LinkKind, otherTaskId: number) => {
    const addByKind: Record<LinkKind, () => Promise<TaskDependencies>> = {
      blockedBy: () => addTaskDependency(selectedTask.id, otherTaskId),
      blocks: onOtherTask(() => addTaskDependency(otherTaskId, selectedTask.id)),
      relatesTo: () => addTaskRelation(selectedTask.id, otherTaskId),
    };
    void run(addByKind[linkKind]);
  };
  const { blockedBy = [], blocks = [], relatesTo = [] } = dependencies ?? {};
  const links = [...blockedBy, ...blocks, ...relatesTo];
  const unavailableIds = new Set([selectedTask.id, ...links.map(item => item.id)]);
  const candidates = (productTasks ?? []).filter(task => !unavailableIds.has(task.id));
  const title = translate(locale, 'taskPlanning.dependencies');
  const openBlockers = blockedBy.filter(item => !item.isDone).length;
  // Nothing linked yet: a single "+ Dependencies" button (nothing at all while loading or for read-only viewers).
  if (!error && !adding && (dependencies === null || links.length === 0))
    return canEdit && dependencies ? (
      <button type="button" onClick={() => setAdding(true)} className="task-add-chip">
        <span aria-hidden="true">+</span>
        {title}
      </button>
    ) : null;
  return (
    <section className="task-workspace-section task-dependencies" aria-label={title}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-semibold text-slate-950 dark:text-slate-100">
          {title}
          {openBlockers > 0 && (
            <span className="ml-2 rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700 dark:bg-rose-500/15 dark:text-rose-300">
              {translate(locale, 'taskPlanning.openBlockers', { count: String(openBlockers) })}
            </span>
          )}
        </h2>
        {canEdit && dependencies && !adding && (
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="text-xs font-semibold text-sky-700 hover:text-sky-900 dark:text-sky-300 dark:hover:text-sky-200"
          >
            + {translate(locale, 'taskPlanning.addDependency')}
          </button>
        )}
      </div>
      {error && (
        <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">
          {error}
        </p>
      )}
      {dependencies && links.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {/* Only the groups that hold links; empty "No dependencies." columns were most of the section's height. */}
          {blockedBy.length > 0 && (
            <DependencyList
              title={translate(locale, 'taskPlanning.blockedBy')}
              items={blockedBy}
              locale={locale}
              productId={selectedTask.productId}
              onRemove={canEdit ? id => void run(() => removeTaskDependency(selectedTask.id, id)) : undefined}
              busy={busy}
            />
          )}
          {blocks.length > 0 && (
            <DependencyList
              title={translate(locale, 'taskPlanning.blocks')}
              items={blocks}
              locale={locale}
              productId={selectedTask.productId}
              busy={busy}
              onRemove={
                canEdit ? id => void run(onOtherTask(() => removeTaskDependency(id, selectedTask.id))) : undefined
              }
            />
          )}
          {relatesTo.length > 0 && (
            <DependencyList
              title={translate(locale, 'taskPlanning.relatesTo')}
              items={relatesTo}
              locale={locale}
              productId={selectedTask.productId}
              busy={busy}
              removeLabelKey="taskPlanning.removeRelation"
              onRemove={canEdit ? id => void run(() => removeTaskRelation(selectedTask.id, id)) : undefined}
            />
          )}
        </div>
      )}
      {canEdit && dependencies && adding && (
        <AddDependencyForm
          taskId={selectedTask.id}
          productId={selectedTask.productId}
          locale={locale}
          busy={busy}
          loadingCandidates={productTasks === null}
          candidates={candidates}
          kind={kind}
          onKindChange={setKind}
          pickedId={picking}
          onPick={setPicking}
          onSubmit={addLink}
          onCancel={() => {
            setAdding(false);
            setPicking('');
          }}
        />
      )}
    </section>
  );
}
