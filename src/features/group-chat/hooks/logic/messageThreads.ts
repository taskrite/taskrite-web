import { parseBusinessTimestamp } from '@/lib/format/businessTime';
import type { ChatMessage } from '../../types';

const bySentTime = (left: ChatMessage, right: ChatMessage) =>
  parseBusinessTimestamp(left.sentAt).getTime() - parseBusinessTimestamp(right.sentAt).getTime();

/** Direct replies per message id, oldest first. */
export function groupRepliesByParent(messages: ChatMessage[]): Map<string, ChatMessage[]> {
  const byParent = new Map<string, ChatMessage[]>();
  messages.forEach(message => {
    if (message.replyToMessageId === undefined || message.replyToMessageId === null) return;
    const parentId = String(message.replyToMessageId);
    const replies = byParent.get(parentId);
    if (replies) replies.push(message);
    else byParent.set(parentId, [message]);
  });
  byParent.forEach(replies => replies.sort(bySentTime));
  return byParent;
}

/** Everything that replies to the root, directly or to one of its replies, oldest first. */
export function collectThreadReplies(rootId: string, repliesByParent: Map<string, ChatMessage[]>): ChatMessage[] {
  const seen = new Set([rootId]);
  const collected: ChatMessage[] = [];
  const queue = [rootId];
  for (let parentId = queue.shift(); parentId !== undefined; parentId = queue.shift()) {
    for (const reply of repliesByParent.get(parentId) ?? []) {
      if (seen.has(reply.id)) continue;
      seen.add(reply.id);
      collected.push(reply);
      queue.push(reply.id);
    }
  }
  return collected.sort(bySentTime);
}
