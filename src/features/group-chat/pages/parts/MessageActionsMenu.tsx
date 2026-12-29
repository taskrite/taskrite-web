import React from 'react';
import clsx from 'clsx';
import { useI18n } from '@/context/LanguageContext';
import { useNotification } from '@/context/NotificationContext';
import { translate } from '@/i18n';
import { getApiErrorMessage } from '@/lib/api/apiErrors';
import { canChangeChatMessage } from '../../hooks/useChatMessageLifecycle';
import type { MessageMenu } from '../../hooks/useMessageMenu';
import type { ChatMessage } from '../../types';
import { formatLastMessagePreview, parseEmbedMessage } from '../../utils/messages/messageFormatting';
import { isCanonicalChatMessageId } from '../../utils/messages/messageMerging';

type MessageActionsMenuProps = {
  menu: MessageMenu;
  isOwn: (message: ChatMessage) => boolean;
  canCreateTask: boolean;
  /** Undefined when the server has no pins. */
  pinnedIds: Set<string> | undefined;
  onReply: (message: ChatMessage) => void;
  onReact: (messageId: string, position: { x: number; y: number }) => void;
  onOpenThread: (messageId: string) => void;
  onTogglePin: (messageId: string) => void;
  onCreateTask: (message: ChatMessage) => void;
  onEdit: (message: ChatMessage) => void;
  onDelete: (message: ChatMessage) => void;
};

/** Where a key moves the focus in a menu of `count` items, or null when the key does not move it. */
function nextItemIndex(key: string, current: number, count: number): number | null {
  if (key === 'Home') return 0;
  if (key === 'End') return count - 1;
  if (key === 'ArrowDown') return (current + 1 + count) % count;
  if (key === 'ArrowUp') return (current - 1 + count) % count;
  return null;
}

const MenuItem: React.FC<{ danger?: boolean; onClick: () => void; children: React.ReactNode }> = ({
  danger = false,
  onClick,
  children,
}) => (
  <button
    type="button"
    role="menuitem"
    onClick={onClick}
    className={clsx(
      'flex w-full items-center gap-2 rounded-md',
      danger && 'border-t border-tr-border',
      'px-2.5 py-1.5 text-left text-[12px] font-medium transition',
      danger
        ? 'text-rose-600 hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-500/10'
        : 'text-tr-text-secondary hover:bg-tr-surface-hover',
    )}
  >
    <span>{children}</span>
  </button>
);

/** The menu of a message: right click, the keyboard's menu key, or "more actions". */
export const MessageActionsMenu: React.FC<MessageActionsMenuProps> = ({
  menu: { menu, message, menuRef, openerRef, close },
  isOwn,
  canCreateTask,
  pinnedIds,
  onReply,
  onReact,
  onOpenThread,
  onTogglePin,
  onCreateTask,
  onEdit,
  onDelete,
}) => {
  const { locale } = useI18n();
  const { addNotification } = useNotification();
  if (!menu || !message) return null;

  const embed = parseEmbedMessage(message.message);
  const isSettled = isCanonicalChatMessageId(message.id) && !message.deletedAt && embed?.type !== 'group_activity';

  const copyText = async () => {
    // A work item is stored as a reference, so its card's title is copied instead.
    const isWorkItem = embed?.type === 'support_ticket' || embed?.type === 'task';
    const copied = isWorkItem ? formatLastMessagePreview(message.message, locale) : message.message;
    try {
      await navigator.clipboard.writeText(copied);
      addNotification(translate(locale, 'ui.groupChatPage.messageTextCopied2'), 'success');
    } catch (error) {
      addNotification(getApiErrorMessage(error, { locale, operation: 'message.send' }), 'error');
    }
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const items = Array.from(event.currentTarget.querySelectorAll('button'));
    const next = nextItemIndex(event.key, items.indexOf(document.activeElement as HTMLButtonElement), items.length);
    if (next === null) return;
    event.preventDefault();
    items[next]?.focus();
  };

  return (
    <div
      ref={menuRef}
      className="fixed z-[220] min-w-[200px] rounded-md border p-1 shadow-sm border-tr-border bg-tr-surface"
      style={{ left: menu.x, top: menu.y }}
      role="menu"
      tabIndex={-1}
      aria-label={translate(locale, 'chatConversation.actions')}
      onKeyDown={handleKeyDown}
      onClick={event => event.stopPropagation()}
    >
      <MenuItem onClick={() => onReply(message)}>{translate(locale, 'ui.groupChatPage.reply3')}</MenuItem>
      <MenuItem onClick={() => onReact(message.id, { x: menu.x, y: menu.y })}>
        {translate(locale, 'ui.groupChatPage.addReaction2')}
      </MenuItem>
      <MenuItem
        onClick={() => {
          void copyText();
          close();
          openerRef.current?.focus({ preventScroll: true });
        }}
      >
        {translate(locale, 'ui.groupChatPage.copyText')}
      </MenuItem>
      {isSettled && (
        <MenuItem onClick={() => onOpenThread(message.id)}>{translate(locale, 'chatThread.open')}</MenuItem>
      )}
      {isSettled && pinnedIds && (
        <MenuItem
          onClick={() => {
            close();
            onTogglePin(message.id);
          }}
        >
          {translate(locale, pinnedIds.has(message.id) ? 'chatPins.unpin' : 'chatPins.pin')}
        </MenuItem>
      )}
      {canCreateTask && !embed && message.message.trim() && (
        <MenuItem
          onClick={() => {
            close();
            onCreateTask(message);
          }}
        >
          {translate(locale, 'chatConversation.createTaskFromMessage')}
        </MenuItem>
      )}
      {canChangeChatMessage(message, isOwn(message)) && (
        <>
          <MenuItem
            onClick={() => {
              onEdit(message);
              close();
            }}
          >
            {translate(locale, 'ui.chatMessageLifecycle.edit')}
          </MenuItem>
          <MenuItem
            danger
            onClick={() => {
              onDelete(message);
              close();
            }}
          >
            {translate(locale, 'ui.chatMessageLifecycle.delete')}
          </MenuItem>
        </>
      )}
    </div>
  );
};
