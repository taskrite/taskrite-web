import { translate } from '@/i18n';
import { TASK_TYPE_ICONS, TASK_TYPES, taskTypeLabel, type TaskType } from '../../utils/planning/taskPlanning';
import type { InspectorFieldProps, PlanningChanges } from './planningProps';
import { forgetProductTasks, useProductTasks } from './useProductTasks';

/** Inspector rows: work type and parent epic. */
export function TaskPlanningInspectorFields({
  selectedTask,
  locale,
  onSavePlanning,
  inputClassName,
  Row,
  onMutate,
}: InspectorFieldProps) {
  const productTasks = useProductTasks(selectedTask.productId);
  const taskType = selectedTask.taskType ?? 'task';
  const epics = (productTasks ?? []).filter(task => task.taskType === 'epic' && task.id !== selectedTask.id);
  const disabled = !onSavePlanning;
  const save = (changes: PlanningChanges) => {
    if (!onSavePlanning) return;
    // A changed type or epic changes what the pickers should offer elsewhere.
    onMutate(async () => {
      await onSavePlanning(changes);
      if (selectedTask.productId) forgetProductTasks(selectedTask.productId);
    });
  };
  return (
    <>
      <Row label={translate(locale, 'taskPlanning.typeLabel')}>
        <select
          aria-label={translate(locale, 'taskPlanning.typeLabel')}
          disabled={disabled}
          value={taskType}
          className={inputClassName}
          onChange={event =>
            save({
              taskType: event.target.value as TaskType,
              ...(event.target.value === 'epic' ? { parentTaskId: null } : {}),
            })
          }
        >
          {TASK_TYPES.map(type => (
            <option key={type} value={type}>
              {TASK_TYPE_ICONS[type]} {taskTypeLabel(type, locale)}
            </option>
          ))}
        </select>
      </Row>
      {taskType !== 'epic' && (
        <Row label={translate(locale, 'taskPlanning.epic')}>
          <select
            aria-label={translate(locale, 'taskPlanning.epic')}
            disabled={disabled || productTasks === null}
            value={selectedTask.parentTaskId ?? ''}
            className={inputClassName}
            onChange={event => save({ parentTaskId: event.target.value ? Number(event.target.value) : null })}
          >
            <option value="">{translate(locale, 'taskPlanning.noEpic')}</option>
            {selectedTask.parentTaskId && !epics.some(epic => epic.id === selectedTask.parentTaskId) && (
              <option value={selectedTask.parentTaskId}>
                {selectedTask.parentTaskTitle ?? `#${selectedTask.parentTaskId}`}
              </option>
            )}
            {epics.map(epic => (
              <option key={epic.id} value={epic.id}>
                {epic.title}
              </option>
            ))}
          </select>
        </Row>
      )}
    </>
  );
}
