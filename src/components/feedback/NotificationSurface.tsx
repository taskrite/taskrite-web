import React from 'react';
import CheckCircleOutline from '../icons/material/CheckCircleOutline';
import Close from '../icons/material/Close';
import ErrorOutline from '../icons/material/ErrorOutline';
import InfoOutlined from '../icons/material/InfoOutlined';
import WarningAmber from '../icons/material/WarningAmber';
import { NotificationSurfaceContext, type Notification } from '@/context/NotificationSurfaceContext';
import { useI18n } from '@/context/LanguageContext';
import './NotificationSurface.css';

const icons = { success: CheckCircleOutline, error: ErrorOutline, warning: WarningAmber, info: InfoOutlined };
// Floating toasts never pile up over the workspace: newest three are shown, the rest collapse.
const VISIBLE_TOASTS = 3;

function NotificationCards({ items, dismiss }: { items: Notification[]; dismiss: (id: number) => void }) {
  const { t } = useI18n();
  return items.map(item => {
    const Icon = icons[item.type];
    return (
      <div key={item.id} className="notification-card" data-tone={item.type} data-placement={item.placement}>
        <Icon fontSize="small" aria-hidden="true" />
        <div className="notification-card-message">
          {item.title && <strong>{item.title}</strong>}
          <div>{item.message}</div>
          {item.actionLabel && (
            <button
              type="button"
              className="notification-action"
              onClick={() => {
                try {
                  item.actionCallback?.();
                } finally {
                  dismiss(item.id);
                }
              }}
            >
              {item.actionLabel}
            </button>
          )}
        </div>
        <button
          type="button"
          className="notification-dismiss"
          onClick={() => dismiss(item.id)}
          aria-label={t('common.dismissNotification')}
        >
          <Close fontSize="small" aria-hidden="true" />
        </button>
      </div>
    );
  });
}

function HiddenToasts({ count, dismissAll }: { count: number; dismissAll: () => void }) {
  const { t } = useI18n();
  return (
    <div className="notification-overflow">
      <span>{t('common.moreNotifications').replace('{count}', String(count))}</span>
      <button type="button" onClick={dismissAll}>
        {t('common.dismissAllNotifications')}
      </button>
    </div>
  );
}

function NotificationSurface({ host }: { host: string | null }) {
  const presentation = React.useContext(NotificationSurfaceContext);
  if (!presentation || presentation.activeHost !== host) return null;
  const { announcement, notifications, dismiss } = presentation;
  const item = announcement?.host === host ? announcement.notification : undefined;
  const message = item && <span key={item.id}>{item.title ? `${item.title}. ${item.message}` : item.message}</span>;
  return (
    <>
      <div className="sr-only" data-notification-live="status" role="status" aria-atomic="true">
        {item?.type !== 'error' ? message : null}
      </div>
      <div className="sr-only" data-notification-live="alert" role="alert" aria-atomic="true">
        {item?.type === 'error' ? message : null}
      </div>
      {notifications.length > 0 && (
        <div
          className={
            host ? 'notification-tray notification-tray-docked' : 'notification-tray notification-tray-floating'
          }
          data-notification-tray={host ? 'docked' : 'floating'}
        >
          {!host && notifications.length > VISIBLE_TOASTS && (
            <HiddenToasts
              count={notifications.length - VISIBLE_TOASTS}
              dismissAll={() => notifications.forEach(notification => dismiss(notification.id))}
            />
          )}
          <NotificationCards items={host ? notifications : notifications.slice(-VISIBLE_TOASTS)} dismiss={dismiss} />
        </div>
      )}
    </>
  );
}

export function NotificationToaster() {
  return <NotificationSurface host={null} />;
}

export function DialogNotificationRegion() {
  const host = React.useId();
  const register = React.useContext(NotificationSurfaceContext)?.register;
  React.useLayoutEffect(() => register?.(host), [host, register]);
  return <NotificationSurface host={host} />;
}
