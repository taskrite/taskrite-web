import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { readShareTaskId, withoutShareTask } from '../utils/composer/taskShareIntent';

/** Task and ticket keys end in their number (AM-12 -> 12). */
const numericIdOf = (id: string | number) => String(id).match(/(\d+)$/)?.[1] || String(id);

/** What the chat URL asks for, and every way the page changes it. */
export function useChatNavigation({ canOpenTasks }: { canOpenTasks: boolean }) {
  const navigate = useNavigate();
  const { pathname, search } = useLocation();

  const goTo = React.useCallback(
    (update: (params: URLSearchParams) => void, options?: { replace: boolean }) => {
      const params = new URLSearchParams(search);
      update(params);
      const query = params.toString();
      navigate({ pathname, search: query ? `?${query}` : '' }, options);
    },
    [navigate, pathname, search],
  );

  const requestedGroupId = React.useMemo(() => {
    const id = Number(new URLSearchParams(search).get('groupId'));
    return Number.isInteger(id) && id > 0 ? id : null;
  }, [search]);
  const requestedMessageId = React.useMemo(() => {
    const id = new URLSearchParams(search).get('messageId');
    return id && /^\d+$/.test(id) ? id : null;
  }, [search]);
  const shareTaskId = React.useMemo(() => readShareTaskId(search), [search]);

  const showConversation = React.useCallback(
    (groupId: number, { replace = false }: { replace?: boolean } = {}) =>
      goTo(
        params => {
          params.set('groupId', String(groupId));
          params.delete('messageId');
        },
        { replace },
      ),
    [goTo],
  );
  const showMessage = React.useCallback(
    (groupId: number, messageId: string) =>
      goTo(params => {
        params.set('groupId', String(groupId));
        params.set('messageId', messageId);
      }),
    [goTo],
  );
  const showConversationList = React.useCallback(
    () =>
      goTo(
        params => {
          params.delete('groupId');
          params.delete('messageId');
        },
        { replace: false },
      ),
    [goTo],
  );
  const dismissTaskShare = React.useCallback(
    () => navigate({ pathname, search: withoutShareTask(search) }, { replace: true }),
    [navigate, pathname, search],
  );

  const openTask = React.useCallback(
    (taskId: string | number) => {
      if (!canOpenTasks) return;
      goTo(params => {
        params.set('taskId', numericIdOf(taskId));
        params.set('taskDrawer', '1');
      });
    },
    [canOpenTasks, goTo],
  );
  const openTicket = React.useCallback(
    (ticketId: string | number) =>
      goTo(params => {
        params.set('ticketId', numericIdOf(ticketId));
        params.set('ticketDrawer', '1');
      }),
    [goTo],
  );

  return {
    navigate,
    requestedGroupId,
    requestedMessageId,
    shareTaskId,
    showConversation,
    showMessage,
    showConversationList,
    dismissTaskShare,
    openTask,
    openTicket,
  };
}

export type ChatNavigation = ReturnType<typeof useChatNavigation>;
