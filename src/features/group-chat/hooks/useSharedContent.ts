import React from 'react';
import { loadSharedItemsHistory } from '../api/loadSharedItemsHistory';
import type { CdnFile, ChatMessage } from '../types';
import { fetchMessagesPage } from './logic/chatRequests';
import {
  connectedFiles,
  connectedLinks,
  connectedTasks,
  connectedTickets,
  linksIn,
  recentActivity,
} from './logic/sharedContent';
import { useConversationMedia } from './useConversationMedia';
import { useConversationSharedItems } from './useConversationSharedItems';

const isImage = (file: CdnFile) => String(file?.mimeType || '').startsWith('image/');

type SharedContentOptions = {
  productId: number | undefined;
  groupId: number | undefined;
  messages: ChatMessage[];
  /** Changes when the user's rights may have changed; what was loaded before is dropped. */
  accessRevision: string;
  authorized: boolean;
  /** Restricted support users see no tasks. */
  hidesTasks: boolean;
};

/** Tasks, tickets, files and links shared in the open conversation. */
export function useSharedContent({
  productId,
  groupId,
  messages,
  accessRevision,
  authorized,
  hidesTasks,
}: SharedContentOptions) {
  const media = useConversationMedia(productId, groupId, accessRevision, authorized);
  const readFromHistory = React.useCallback(
    (id: number, signal?: AbortSignal) => loadSharedItemsHistory(id, fetchMessagesPage, hidesTasks, signal, productId),
    [hidesTasks, productId],
  );
  const work = useConversationSharedItems(productId, groupId, readFromHistory, accessRevision, authorized);

  const { files, setFiles, load: loadFiles } = media;
  const { items, setItems, load: loadWork } = work;
  const tasks = React.useMemo(() => (hidesTasks ? [] : items.tasks), [hidesTasks, items.tasks]);

  const links = React.useMemo(() => linksIn(messages), [messages]);
  const photos = React.useMemo(() => files.filter(isImage), [files]);
  const documents = React.useMemo(() => files.filter(file => !isImage(file)), [files]);
  const taskItems = React.useMemo(() => connectedTasks(tasks, messages), [tasks, messages]);
  const ticketItems = React.useMemo(() => connectedTickets(items.tickets, messages), [items.tickets, messages]);
  const fileItems = React.useMemo(() => connectedFiles(files, messages), [files, messages]);
  const linkItems = React.useMemo(() => connectedLinks(messages), [messages]);
  const activityItems = React.useMemo(() => recentActivity(messages), [messages]);

  const load = React.useCallback(
    (id: number) => {
      void loadFiles(id);
      void loadWork(id);
    },
    [loadFiles, loadWork],
  );
  const reset = React.useCallback(() => {
    setFiles([]);
    setItems({ tasks: [], tickets: [] });
  }, [setFiles, setItems]);
  const addFile = React.useCallback(
    (file: CdnFile) => setFiles(current => [file, ...current.filter(item => Number(item.id) !== Number(file.id))]),
    [setFiles],
  );

  return {
    tasks,
    tickets: items.tickets,
    links,
    photos,
    documents,
    connectedTasks: taskItems,
    connectedTickets: ticketItems,
    connectedFiles: fileItems,
    connectedLinks: linkItems,
    recentActivity: activityItems,
    workLoading: work.loading,
    workError: work.error,
    load,
    reloadWork: loadWork,
    reset,
    addFile,
  };
}

export type SharedContent = ReturnType<typeof useSharedContent>;
