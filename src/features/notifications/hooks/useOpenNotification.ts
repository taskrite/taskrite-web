import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useI18n } from '@/context/LanguageContext';
import { useProduct } from '@/context/ProductContext';
import { useWorkspaceAsyncScope } from '@/hooks/useAsyncScope';
import type { NotificationItem } from '../types';
import { NotificationTargetError, resolveNotificationTarget } from '../utils/notificationTarget';

type Options = {
  markAsRead: (id: number) => Promise<boolean>;
  /** Must be stable: it is called whenever the workspace or account changes. */
  setPanelOpen: (open: boolean) => void;
};

/**
 * Opens what a notification points to, after the server confirmed that the user may see it. One notification
 * is opened at a time; a workspace or account change abandons the attempt.
 */
export function useOpenNotification({ markAsRead, setPanelOpen }: Options) {
  const { t } = useI18n();
  const { products, setCurrentProduct } = useProduct();
  const { key: scopeKey, capture } = useWorkspaceAsyncScope();
  const navigate = useNavigate();
  const [targetError, setTargetError] = React.useState<string | null>(null);
  const [failedTarget, setFailedTarget] = React.useState<NotificationItem | null>(null);
  const [failedReadId, setFailedReadId] = React.useState<number | null>(null);
  const [opening, setOpening] = React.useState(false);
  const attemptRef = React.useRef<object | null>(null);
  const productsRef = React.useRef(products);
  productsRef.current = products;

  React.useLayoutEffect(() => {
    attemptRef.current = null;
    setOpening(false);
    setPanelOpen(false);
    setFailedTarget(null);
    setTargetError(null);
    setFailedReadId(null);
  }, [scopeKey, setPanelOpen]);

  const openNotification = React.useCallback(
    async (notification: NotificationItem) => {
      if (attemptRef.current) return;
      const ownsScope = capture();
      const attempt = {};
      attemptRef.current = attempt;
      setOpening(true);
      setTargetError(null);
      setFailedTarget(null);
      try {
        const target = notification.actionUrl
          ? await resolveNotificationTarget(notification.actionUrl, products)
          : null;
        if (!ownsScope()) return;
        if (!notification.isRead && notification.id > 0) {
          const read = await markAsRead(notification.id);
          if (!ownsScope()) return;
          setFailedReadId(read === false ? notification.id : null);
        }
        if (target?.productId && !productsRef.current.some(product => product.id === target.productId)) return;
        if (target) {
          if (target.productId) setCurrentProduct(target.productId);
          setPanelOpen(false);
          navigate(target.href);
        }
      } catch (error) {
        if (!ownsScope()) return;
        setFailedTarget(notification);
        setPanelOpen(true);
        setTargetError(t(`notificationBell.${error instanceof NotificationTargetError ? error.reason : 'network'}`));
      } finally {
        if (attemptRef.current === attempt) {
          attemptRef.current = null;
          setOpening(false);
        }
      }
    },
    [capture, products, setCurrentProduct, setPanelOpen, markAsRead, navigate, t],
  );

  // Desktop notifications are shown by MessageContext and ask to be opened through this event.
  React.useEffect(() => {
    const open = (event: Event) => void openNotification((event as CustomEvent).detail);
    window.addEventListener('taskrite:open-notification', open);
    return () => window.removeEventListener('taskrite:open-notification', open);
  }, [openNotification]);

  const retryRead = async () => {
    if (failedReadId !== null && (await markAsRead(failedReadId))) setFailedReadId(null);
  };
  const clearTargetError = () => setTargetError(null);

  return { openNotification, opening, targetError, failedTarget, failedReadId, retryRead, clearTargetError };
}
