import { createContext } from 'react';

export interface Notification {
  id: number;
  title?: string;
  message: string;
  type: 'success' | 'error' | 'info' | 'warning';
  duration: number;
  placement?: 'below-navigation';
  dismissible: boolean;
  actionLabel?: string;
  actionCallback?: (() => void) | null;
}

export const NotificationSurfaceContext = createContext<{
  notifications: Notification[];
  activeHost: string | null;
  announcement: { host: string | null; notification: Notification } | null;
  register: (id: string) => () => void;
  dismiss: (id: number) => void;
} | null>(null);
