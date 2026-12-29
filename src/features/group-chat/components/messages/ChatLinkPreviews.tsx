import React from 'react';
import { SupportTicketEmbed, TaskEmbed } from './MessageEmbeds';
import type { SupportTicket, Task } from '../../types';
import { findInternalReferences } from '@/features/cross-links/crossLinks';

/**
 * Preview cards for TaskRite task/ticket links typed or pasted into a chat message. The cards reuse
 * the shared-item embeds, which load details through the permission-checked chat endpoints, so a
 * reader without access sees "unavailable" rather than the record.
 */
export function ChatLinkPreviews({
  text,
  isDark,
  locale,
  allowTasks,
  onOpenTask,
  onOpenTicket,
}: {
  text: string;
  isDark: boolean;
  locale: string;
  allowTasks: boolean;
  onOpenTask: (taskId: number) => void;
  onOpenTicket: (ticketId: number) => void;
}) {
  const origin = typeof window === 'undefined' ? 'http://localhost' : window.location.origin;
  const references = React.useMemo(
    () => findInternalReferences(text, origin).filter(reference => allowTasks || reference.kind !== 'task'),
    [allowTasks, origin, text],
  );
  if (references.length === 0) return null;
  return (
    <div className="chat-link-previews mt-1 flex w-full max-w-md flex-col gap-1" data-testid="chat-link-previews">
      {references.map(reference =>
        reference.kind === 'task' ? (
          <TaskEmbed
            key={`task-${reference.id}`}
            task={{ taskId: reference.id } as Task}
            isDark={isDark}
            locale={locale}
            onOpen={onOpenTask}
          />
        ) : (
          <SupportTicketEmbed
            key={`ticket-${reference.id}`}
            ticket={{ id: reference.id } as SupportTicket}
            isDark={isDark}
            locale={locale}
            onOpen={onOpenTicket}
          />
        ),
      )}
    </div>
  );
}
