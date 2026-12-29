import React from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { useI18n } from '@/context/LanguageContext';
import { useProduct } from '@/context/ProductContext';
import { useMessage } from '../context/MessageContext';
import { useNotificationPopover } from '../hooks/useNotificationPopover';
import { useOpenNotification } from '../hooks/useOpenNotification';
import type { NotificationItem } from '../types';
import { notificationCopy } from '../utils/notificationCopy';
import NotificationIcon, { BELL_PATH } from './NotificationIcon';
import NotificationRow from './NotificationRow';

const NotificationBell: React.FC = () => {
  const { locale, t } = useI18n();
  const {
    messages,
    unreadCount,
    loadState,
    mutationError,
    pendingIds = [],
    fetchMessages,
    markAsRead,
    markAllAsRead,
    deleteMessage,
  } = useMessage();
  const { products } = useProduct();
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = React.useState(false);
  const close = React.useCallback(() => setIsOpen(false), []);
  const target = useOpenNotification({ markAsRead, setPanelOpen: setIsOpen });
  const { openNotification, opening, targetError, failedTarget, failedReadId } = target;
  const { triggerRef, panelRef, left } = useNotificationPopover(isOpen, close);
  const notifications = messages.map((message): NotificationItem => ({
    ...message,
    ...notificationCopy(message, locale),
    isRead: message.read,
  }));

  const renderList = () => {
    if (notifications.length > 0)
      return notifications.map(notification => (
        <NotificationRow
          key={notification.id}
          notification={notification}
          products={products}
          opening={opening}
          pending={pendingIds.includes(notification.id)}
          onOpen={openNotification}
          onDelete={deleteMessage}
        />
      ));
    if (loadState === 'loading')
      return (
        <p role="status" className="px-4 py-10 text-center text-sm text-slate-500">
          {t('notificationBell.loading')}
        </p>
      );
    if (loadState === 'error')
      return (
        <div role="alert" className="px-4 py-8 text-center text-sm text-slate-500">
          <p>{t('notificationBell.loadError')}</p>
          <button type="button" className="nav-popover-item mt-2 justify-center" onClick={() => void fetchMessages()}>
            {t('notificationBell.retry')}
          </button>
        </div>
      );
    return (
      <div className="flex flex-col items-center justify-center px-4 py-12">
        <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300">
          <NotificationIcon />
        </span>
        <p className="text-sm font-medium text-tr-text-tertiary">{t('notificationBell.empty')}</p>
      </div>
    );
  };

  return (
    <div className="relative">
      {!isOpen && (failedReadId !== null || mutationError) && (
        <div
          role="alert"
          className="fixed bottom-4 left-4 right-4 z-[100] rounded-lg border border-red-300 bg-white p-4 text-sm text-red-700 shadow-lg sm:left-auto sm:max-w-sm"
        >
          {t('notificationBell.updateError')}
          {failedReadId !== null && (
            <button
              type="button"
              className="ml-3 underline"
              disabled={pendingIds.includes(failedReadId)}
              onClick={() => void target.retryRead()}
            >
              {t('notificationBell.retry')}
            </button>
          )}
        </div>
      )}
      <button
        ref={triggerRef}
        type="button"
        onClick={() => {
          setIsOpen(!isOpen);
          target.clearTargetError();
        }}
        className="relative rounded-lg p-2 transition-all text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700"
        title={t('notificationBell.title')}
        aria-label={t('notificationBell.title')}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
      >
        <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d={BELL_PATH} />
        </svg>

        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-red-500 text-xs font-bold text-white">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen &&
        createPortal(
          <div
            ref={panelRef}
            role="dialog"
            aria-label={t('notificationBell.title')}
            className="nav-popover nav-notification-panel fixed top-14 z-[90] flex w-[min(24rem,calc(100vw-16px))] flex-col overflow-hidden border-tr-border bg-tr-surface"
            style={{ left }}
          >
            <div className="flex items-center justify-between border-b px-4 py-3 border-tr-border">
              <div>
                <h3 className="text-sm font-bold text-tr-text-primary">{t('notificationBell.title')}</h3>
                <p className="mt-0.5 text-xs text-tr-text-tertiary">
                  {unreadCount > 0
                    ? t('notificationBell.unreadCount', { count: unreadCount })
                    : t('notificationBell.allRead')}
                </p>
              </div>
              {unreadCount > 0 && (
                <button
                  disabled={pendingIds.length > 0}
                  onClick={markAllAsRead}
                  className="rounded-lg px-3 py-1.5 text-xs font-semibold transition bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-700 dark:text-slate-300 dark:hover:bg-slate-600"
                >
                  {t('notificationBell.markAllRead')}
                </button>
              )}
            </div>

            <div className="min-h-0 overflow-y-auto">
              {(targetError || mutationError || failedReadId !== null) && (
                <p role="alert" className="px-4 py-3 text-sm text-red-500">
                  {targetError || t('notificationBell.updateError')}
                  {targetError && failedTarget && (
                    <button
                      type="button"
                      className="ml-3 underline"
                      disabled={opening}
                      onClick={() => void openNotification(failedTarget)}
                    >
                      {t('notificationBell.retry')}
                    </button>
                  )}
                </p>
              )}
              {loadState === 'error' && notifications.length > 0 && (
                <div role="alert" className="px-4 py-3 text-sm">
                  <p>{t('notificationBell.stale')}</p>
                  <button onClick={() => void fetchMessages()}>{t('notificationBell.retry')}</button>
                </div>
              )}
              {renderList()}
            </div>
            <div className="border-t px-4 py-2 border-tr-border">
              <button
                type="button"
                className="text-xs font-semibold text-sky-700 hover:underline dark:text-sky-300"
                onClick={() => {
                  setIsOpen(false);
                  navigate('/crm/preferences');
                }}
              >
                {t('notificationBell.settings')}
              </button>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
};

export default NotificationBell;
