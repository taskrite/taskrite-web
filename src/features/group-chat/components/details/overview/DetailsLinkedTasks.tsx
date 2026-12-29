import { chatPanelText } from '../../../utils/chatPanelText';
import { rawWorkflowState, workflowDisplayLabel, workflowTone } from '../../../utils/workItemDisplay';
import { DetailsSection } from '../DetailsSection';

export type DetailsLinkedTask = { taskId: number; title: string; statusColumn?: string; statusText?: string };

const PREVIEW_LIMIT = 3;

export function DetailsLinkedTasks({
  tasks,
  locale,
  onOpen,
  onSeeAll,
}: {
  tasks: DetailsLinkedTask[];
  locale: string;
  onOpen?: (taskId: number) => void;
  onSeeAll?: () => void;
}) {
  if (!tasks.length) return null;
  return (
    <DetailsSection
      title={chatPanelText(locale, 'linkedTasks')}
      count={tasks.length}
      action={
        tasks.length > PREVIEW_LIMIT && onSeeAll ? (
          <button type="button" className="chat-section-link" onClick={onSeeAll}>
            {chatPanelText(locale, 'seeAll')}
          </button>
        ) : undefined
      }
    >
      <ul className="chat-details-tasks">
        {tasks.slice(0, PREVIEW_LIMIT).map(task => {
          const status = workflowDisplayLabel(task, locale);
          return (
            <li key={task.taskId}>
              <button type="button" onClick={() => onOpen?.(task.taskId)} disabled={!onOpen}>
                <span className="chat-details-task-title" title={task.title}>
                  {task.title}
                </span>
                {status && (
                  <span className="chat-details-task-status" data-tone={workflowTone(rawWorkflowState(task))}>
                    {status}
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </DetailsSection>
  );
}
