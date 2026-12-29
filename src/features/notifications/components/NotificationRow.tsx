import React from 'react';
import clsx from 'clsx';
import AuthenticatedImage from '@/components/ui/AuthenticatedImage';
import { useI18n } from '@/context/LanguageContext';
import type { Product } from '@/context/ProductContext';
import type { NotificationItem } from '../types';
import { notificationProductId } from '../utils/notificationTarget';
import { notificationDateTime, timeAgo } from '../utils/notificationTime';
import NotificationIcon from './NotificationIcon';

/** Kind shown under the text; also the last part of its translation key. */
function notificationType({ icon, category }: NotificationItem) {
  if (icon === 'mention' || icon === 'task') return icon;
  if (category === 'support') return 'support';
  return icon === 'meeting' ? 'calendar' : 'system';
}

function productSuffix(product: Product | undefined) {
  if (!product) return '';
  return ` · ${product.name}${product.accountName ? ` · ${product.accountName}` : ''}`;
}

function ActorAvatar({ notification }: { notification: NotificationItem }) {
  const { actorAvatarUrl, actorDisplayName, actorUsername, title } = notification;
  if (actorAvatarUrl)
    return (
      <AuthenticatedImage
        src={actorAvatarUrl}
        alt={actorDisplayName || actorUsername || title}
        className="h-10 w-10 rounded-full object-cover"
      />
    );
  const label = (actorDisplayName || actorUsername || title || '?').trim();
  return <span className="text-sm font-semibold">{label.charAt(0).toUpperCase()}</span>;
}

type Props = {
  notification: NotificationItem;
  products: Product[];
  /** Some notification is being opened. */
  opening: boolean;
  /** This notification is being updated or deleted. */
  pending: boolean;
  onOpen: (notification: NotificationItem) => Promise<void>;
  onDelete: (id: number) => Promise<boolean>;
};

export default function NotificationRow({ notification, products, opening, pending, onOpen, onDelete }: Props) {
  const { locale, t } = useI18n();
  const hasActor = Boolean(notification.actorAvatarUrl || notification.actorDisplayName || notification.actorUsername);
  const productId = notificationProductId(notification.actionUrl);
  const product = products.find(item => item.id === productId);

  return (
    <div
      className={clsx(
        'group relative flex items-start border-b px-3 py-2.5 transition-colors',
        !notification.isRead && 'bg-blue-50/50 dark:bg-blue-900/20',
        'border-slate-100 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800',
      )}
    >
      <button
        type="button"
        disabled={opening || pending}
        className="flex min-w-0 flex-1 items-start gap-3 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-500"
        onClick={() => void onOpen(notification)}
      >
        <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-tr-surface-hover text-tr-text-secondary">
          {hasActor ? (
            <ActorAvatar notification={notification} />
          ) : (
            <NotificationIcon icon={notification.icon} category={notification.category} />
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="mb-1 flex items-start justify-between gap-2">
            <h4 className="line-clamp-1 text-sm font-semibold text-tr-text-primary">{notification.title}</h4>
            {!notification.isRead && (
              <span className="mt-1 h-2 w-2 flex-shrink-0 rounded-full bg-blue-500">
                <span className="sr-only">{t('notificationBell.unread')}</span>
              </span>
            )}
          </div>
          <p className="mb-1 line-clamp-2 text-xs text-slate-600 dark:text-slate-400">{notification.content}</p>
          <span className="block text-xs text-slate-500">
            {t(`notificationBell.types.${notificationType(notification)}`)}
            {productSuffix(product)}
          </span>
          <span title={notificationDateTime(notification.timestamp, locale)} className="text-xs text-tr-text-tertiary">
            {timeAgo(notification.timestamp, locale, t)}
          </span>
        </div>
      </button>
      <button
        type="button"
        disabled={pending}
        onClick={e => {
          e.stopPropagation();
          void onDelete(notification.id);
        }}
        className="flex-shrink-0 rounded-lg p-1.5 opacity-70 transition-opacity hover:opacity-100 focus:opacity-100 text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-900/40"
        title={t('common.delete')}
        aria-label={t('common.delete')}
      >
        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>
    </div>
  );
}
