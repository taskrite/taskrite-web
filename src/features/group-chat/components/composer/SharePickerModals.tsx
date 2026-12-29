import { taskKey } from '@/features/task-management/utils/taskKey';
import { translate } from '@/i18n';
import type { SupportTicket, Task } from '../../types';
import { assigneeLabel, priorityLabel, ticketStatusLabel } from '../../utils/workItemDisplay';
import { PriorityBadge, ResourceBadge, TicketStatusBadge } from './share-picker/ResourceBadges';
import { OptionDetail, SharePickerDialog, SharePickerOption } from './share-picker/SharePickerDialog';

const TASK_ICON_PATH =
  'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2';
const TICKET_ICON_PATH =
  'M15 5v2m0 4v2m0 4v2M5 5a2 2 0 00-2 2v3a2 2 0 110 4v3a2 2 0 002 2h14a2 2 0 002-2v-3a2 2 0 110-4V7a2 2 0 00-2-2H5z';

type PickerProps = {
  isDark: boolean;
  locale: string;
  search: string;
  onSearchChange: (value: string) => void;
  onClose: () => void;
};

type TaskPickerModalProps = PickerProps & {
  tasks: Task[];
  onSelectTask: (task: Task) => void;
};

type SupportTicketPickerModalProps = PickerProps & {
  tickets: SupportTicket[];
  /** The user is not in any department of this product, so no ticket can be shared. */
  accessDenied?: boolean;
  onSelectTicket: (ticket: SupportTicket) => void;
};

const priorityText = (locale: string, priority: string | undefined, scope: 'task' | 'ticket') =>
  priorityLabel(locale, (priority || 'medium').toLowerCase(), scope);

export function TaskPickerModal({ tasks, onSelectTask, ...picker }: TaskPickerModalProps) {
  const t = (key: string) => translate(picker.locale, `ui.sharePickerModals.${key}`);
  return (
    <SharePickerDialog
      {...picker}
      title={t('shareTask')}
      iconPath={TASK_ICON_PATH}
      searchPlaceholder={t('searchTasks')}
    >
      {tasks.length === 0 && (
        <p className="text-center py-8 text-sm text-tr-text-tertiary">
          {t(picker.search ? 'noTasksFound' : 'noTasksYet')}
        </p>
      )}
      {tasks.map(task => (
        <SharePickerOption
          key={task.taskId}
          tone="blue"
          iconPath={TASK_ICON_PATH}
          kindLabel={t('taskReference')}
          title={task.title}
          badge={
            <PriorityBadge
              value={task.priority}
              label={priorityText(picker.locale, task.priority, 'task')}
              size="large"
            />
          }
          onSelect={() => onSelectTask(task)}
        >
          <OptionDetail>{taskKey(task.taskId)}</OptionDetail>
          <OptionDetail>
            {'->'} {assigneeLabel(task.assignedTo, picker.locale)}
          </OptionDetail>
          {task.statusColumn && <ResourceBadge tone="slate">{task.statusColumn}</ResourceBadge>}
        </SharePickerOption>
      ))}
    </SharePickerDialog>
  );
}

export function SupportTicketPickerModal({
  tickets,
  accessDenied = false,
  onSelectTicket,
  ...picker
}: SupportTicketPickerModalProps) {
  const t = (key: string) => translate(picker.locale, `ui.sharePickerModals.${key}`);
  const emptyKey = () => {
    if (accessDenied) return 'ticketsNeedDepartment';
    return picker.search ? 'noTicketsFound' : 'noTicketsYet';
  };
  return (
    <SharePickerDialog
      {...picker}
      title={t('shareTicket')}
      iconPath={TICKET_ICON_PATH}
      searchPlaceholder={t('searchTickets')}
    >
      {tickets.length === 0 && (
        <p className="text-center py-8 text-sm text-slate-600 dark:text-slate-400">{t(emptyKey())}</p>
      )}
      {tickets.map(ticket => (
        <SharePickerOption
          key={ticket.id}
          tone="emerald"
          iconPath={TICKET_ICON_PATH}
          kindLabel={t('ticketReference')}
          title={ticket.title}
          badge={
            <TicketStatusBadge
              value={ticket.status}
              label={ticketStatusLabel(ticket.status, picker.locale)}
              size="large"
            />
          }
          description={ticket.description}
          onSelect={() => onSelectTicket(ticket)}
        >
          <TicketStatusBadge value={ticket.status} label={ticketStatusLabel(ticket.status, picker.locale)} />
          <PriorityBadge value={ticket.priority} label={priorityText(picker.locale, ticket.priority, 'ticket')} />
          <OptionDetail>
            {ticket.fromDepartment} {'->'} {ticket.toDepartment}
          </OptionDetail>
          {ticket.assignedTo && (
            <OptionDetail>
              {'->'} {assigneeLabel(ticket.assignedTo, picker.locale)}
            </OptionDetail>
          )}
        </SharePickerOption>
      ))}
    </SharePickerDialog>
  );
}
