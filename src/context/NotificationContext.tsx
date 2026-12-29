import React, { createContext, useContext, useState, type ReactNode } from 'react';
import { NotificationSurfaceContext, type Notification } from './NotificationSurfaceContext';

export { NotificationToaster } from '../components/feedback/NotificationSurface';

interface NotificationContextType {
  notifications: Notification[];
  addNotification: (
    message: string,
    type?: Notification['type'],
    timing?: number | { duration?: number; placement?: Notification['placement'] },
    title?: string,
    actionLabel?: string,
    actionCallback?: (() => void) | null,
  ) => void;
  removeNotification: (id: number) => void;
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

export const useNotification = () => {
  const context = useContext(NotificationContext);
  if (!context) throw new Error('useNotification must be used within NotificationProvider');
  return context;
};

export function NotificationProvider({ children, scopeKey = '' }: { children: ReactNode; scopeKey?: string }) {
  // eslint-disable-next-line react-hooks/exhaustive-deps -- a fresh identity token per scopeKey is the point
  const scope = React.useMemo(() => ({}), [scopeKey]);
  const liveScope = React.useRef(scope);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [hosts, setHosts] = useState<string[]>([]);
  const activeHost = hosts[hosts.length - 1] ?? null;
  const currentHost = React.useRef<string | null>(null);
  const [announcement, setAnnouncement] = useState<{ host: string | null; notification: Notification } | null>(null);
  const timers = React.useRef(new Map<number, ReturnType<typeof setTimeout>>());
  const active = React.useRef(new Map<number, Notification>());
  const queue = React.useRef<Notification[]>([]);
  const announcing = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const nextId = React.useRef(0);

  React.useLayoutEffect(() => {
    currentHost.current = activeHost;
  }, [activeHost]);
  React.useLayoutEffect(() => {
    liveScope.current = scope;
    setNotifications([]);
    setAnnouncement(null);
    return () => {
      liveScope.current = {};
      timers.current.forEach(clearTimeout);
      // eslint-disable-next-line react-hooks/exhaustive-deps -- request counter / live collection, not a DOM ref: cleanup must act on the current value
      timers.current.clear();
      // eslint-disable-next-line react-hooks/exhaustive-deps -- request counter / live collection, not a DOM ref: cleanup must act on the current value
      active.current.clear();
      queue.current = [];
      if (announcing.current !== null) clearTimeout(announcing.current);
      announcing.current = null;
    };
  }, [scope]);

  const removeNotification = React.useCallback((id: number) => {
    if (!active.current.delete(id)) return;
    clearTimeout(timers.current.get(id));
    timers.current.delete(id);
    queue.current = queue.current.filter(item => item.id !== id);
    setNotifications(items => items.filter(item => item.id !== id));
    setAnnouncement(current => (current?.notification.id === id ? null : current));
  }, []);

  const startAnnouncements = React.useCallback(
    function schedule(delay: number) {
      if (announcing.current !== null) return;
      announcing.current = setTimeout(() => {
        announcing.current = null;
        const item = queue.current.shift();
        if (!item) return;
        const readingTime = Math.max(850, Math.min(2400, 40 * (item.message.length + (item.title?.length ?? 0))));
        setAnnouncement({ host: currentHost.current, notification: item });
        timers.current.set(
          item.id,
          setTimeout(() => removeNotification(item.id), Math.max(item.duration, readingTime)),
        );
        schedule(readingTime);
      }, delay);
    },
    [removeNotification],
  );

  const addNotification = React.useCallback<NotificationContextType['addNotification']>(
    (message, type = 'info', timing = 3500, title, actionLabel, actionCallback) => {
      if (liveScope.current !== scope || !message.trim()) return;
      const duplicate = Array.from(active.current.values()).some(
        item =>
          item.message === message &&
          item.type === type &&
          item.title === title &&
          (type === 'error' || (!actionLabel && !item.actionLabel)),
      );
      if (duplicate) return;
      const { duration = 3500, placement } =
        typeof timing === 'number' ? { duration: timing, placement: undefined } : timing;
      const item = {
        id: ++nextId.current,
        message,
        type,
        duration,
        placement,
        title,
        actionLabel,
        actionCallback,
        dismissible: true,
      };
      active.current.set(item.id, item);
      setNotifications(items => [...items, item]);
      queue.current.push(item);
      startAnnouncements(80);
    },
    [scope, startAnnouncements],
  );

  const register = React.useCallback((id: string) => {
    setHosts(items => [...items, id]);
    return () => setHosts(items => items.filter(item => item !== id));
  }, []);

  const value = React.useMemo(
    () => ({ notifications, addNotification, removeNotification }),
    [notifications, addNotification, removeNotification],
  );
  const presentation = React.useMemo(
    () => ({
      notifications,
      activeHost,
      announcement,
      register,
      dismiss: removeNotification,
    }),
    [notifications, activeHost, announcement, register, removeNotification],
  );

  return (
    <NotificationContext.Provider value={value}>
      <NotificationSurfaceContext.Provider value={presentation}>{children}</NotificationSurfaceContext.Provider>
    </NotificationContext.Provider>
  );
}
