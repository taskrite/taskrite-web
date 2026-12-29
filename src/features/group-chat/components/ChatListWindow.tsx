import type React from 'react';
import { translate } from '@/i18n';

/** "Show more" under a list that is rendered a page at a time; nothing once everything is shown. */
export function ChatListWindow({
  children,
  count,
  limit,
  onMore,
  locale,
}: {
  children?: React.ReactNode;
  count: number;
  limit: number;
  onMore: () => void;
  locale: string;
}) {
  return (
    <>
      {children}
      {count > limit && (
        <button type="button" className="chat-list-more" onClick={onMore}>
          {translate(locale, 'chatNavigation.showMore', { visible: limit, total: count })}
        </button>
      )}
    </>
  );
}
