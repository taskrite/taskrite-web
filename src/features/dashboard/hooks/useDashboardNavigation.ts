import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

/** The drawers identify a record by its number; list items carry ids such as "task-42". */
function recordNumber(id: string) {
  return String(id).match(/(\d+)$/)?.[1] || String(id);
}

/** Opens tasks and tickets in the drawers over the current page. */
export function useDashboardNavigation() {
  const navigate = useNavigate();
  const { pathname, search } = useLocation();

  const openDrawer = React.useCallback(
    (kind: 'task' | 'ticket', id: string) => {
      const params = new URLSearchParams(search);
      params.set(`${kind}Id`, recordNumber(id));
      params.set(`${kind}Drawer`, '1');
      navigate({ pathname, search: `?${params.toString()}` });
    },
    [pathname, search, navigate],
  );
  const openTask = React.useCallback((taskId: string) => openDrawer('task', taskId), [openDrawer]);
  const openSupport = React.useCallback(
    (ticketId?: string) => (ticketId ? openDrawer('ticket', ticketId) : navigate('/crm/support-tickets')),
    [openDrawer, navigate],
  );
  const openTasks = () => navigate('/crm/task-management');

  return { openTask, openTasks, openSupport };
}
