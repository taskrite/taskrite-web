import React from 'react';
import { useI18n } from '@/context/LanguageContext';
import { useTheme } from '@/context/ThemeContext';
import { SupportTicketPickerModal, TaskPickerModal } from '../../components/composer/SharePickerModals';
import type { SharePickers } from '../../hooks/useSharePickers';
import type { WorkItemSharing } from '../../hooks/useWorkItemSharing';

type SharePickerDialogsProps = { pickers: SharePickers; sharing: WorkItemSharing; canShareTasks: boolean };

/** Choosing a task or a ticket to post in the open conversation. */
export const SharePickerDialogs: React.FC<SharePickerDialogsProps> = ({ pickers, sharing, canShareTasks }) => {
  const { locale } = useI18n();
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  if (pickers.open === 'task' && canShareTasks)
    return (
      <TaskPickerModal
        tasks={pickers.tasks}
        search={pickers.taskSearch}
        isDark={isDark}
        locale={locale}
        onSearchChange={pickers.setTaskSearch}
        onClose={pickers.closeTaskPicker}
        onSelectTask={task => void sharing.shareTask(task)}
      />
    );
  if (pickers.open === 'ticket')
    return (
      <SupportTicketPickerModal
        tickets={pickers.tickets}
        accessDenied={pickers.ticketsDenied}
        search={pickers.ticketSearch}
        isDark={isDark}
        locale={locale}
        onSearchChange={pickers.setTicketSearch}
        onClose={pickers.closeTicketPicker}
        onSelectTicket={sharing.shareTicket}
      />
    );
  return null;
};
