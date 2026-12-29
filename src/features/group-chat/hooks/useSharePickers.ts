import { useCallback, useEffect, useState } from 'react';
import API_URLS from '@/config/apiConfig';
import { authFetch } from '@/lib/api/apiClient';
import type { SupportTicket, Task } from '../types';

const SEARCH_DEBOUNCE_MS = 300;

export type SharePicker = 'task' | 'ticket';

const withSearch = (url: string, search: string) => (search ? `${url}?search=${encodeURIComponent(search)}` : url);

const fetchTasks = (productId: number, search = ''): Promise<Task[]> =>
  authFetch(withSearch(API_URLS.chatTasks(productId), search))
    .then(response => (response.ok ? response.json() : []))
    .then(data => (Array.isArray(data) ? data : []));

/** The "share a task" and "share a ticket" pickers: which one is open, its search and its results. */
export function useSharePickers(productId: number | undefined, hidesTasks: boolean) {
  const [open, setOpen] = useState<SharePicker | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [taskSearch, setTaskSearch] = useState('');
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [ticketSearch, setTicketSearch] = useState('');
  const [ticketsDenied, setTicketsDenied] = useState(false);
  const ticketPickerOpen = open === 'ticket';

  useEffect(() => {
    if (hidesTasks) setTasks([]);
    else if (productId) void fetchTasks(productId).then(setTasks);
  }, [hidesTasks, productId]);

  useEffect(() => {
    if (hidesTasks || !productId) return;
    const timer = setTimeout(
      () => void fetchTasks(productId, taskSearch.trim() ? taskSearch : '').then(setTasks),
      SEARCH_DEBOUNCE_MS,
    );
    return () => clearTimeout(timer);
  }, [hidesTasks, taskSearch, productId]);

  // Tickets are only needed by the share picker, so they load when it opens. Sharing is limited to members of a
  // department in the product; the API answers 403 for everyone else (including workspace owners outside every
  // department), and the picker explains that instead of showing an empty list.
  useEffect(() => {
    if (!productId || !ticketPickerOpen) return;
    let active = true;
    const search = ticketSearch.trim();
    const timer = setTimeout(
      () => {
        authFetch(withSearch(API_URLS.chatSupportTickets(productId), search))
          .then(async response => {
            if (!active) return;
            setTicketsDenied(response.status === 403);
            const data = response.ok ? await response.json() : [];
            if (active) setTickets(Array.isArray(data) ? data : []);
          })
          .catch(() => {
            if (active) setTickets([]);
          });
      },
      search ? SEARCH_DEBOUNCE_MS : 0,
    );
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [ticketPickerOpen, ticketSearch, productId]);

  const show = useCallback((picker: SharePicker) => setOpen(picker), []);
  /** Closes the pickers and keeps what was searched for. */
  const hide = useCallback(() => setOpen(null), []);
  const closeTaskPicker = useCallback(() => {
    setOpen(current => (current === 'task' ? null : current));
    setTaskSearch('');
  }, []);
  const closeTicketPicker = useCallback(() => {
    setOpen(current => (current === 'ticket' ? null : current));
    setTicketSearch('');
  }, []);

  return {
    open,
    show,
    hide,
    tasks,
    taskSearch,
    setTaskSearch,
    closeTaskPicker,
    tickets,
    ticketSearch,
    setTicketSearch,
    ticketsDenied,
    closeTicketPicker,
  };
}

export type SharePickers = ReturnType<typeof useSharePickers>;
