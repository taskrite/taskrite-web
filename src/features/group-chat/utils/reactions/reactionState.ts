import type { ChatMessage } from '../../types';
import type { SignalRReactionUpdate } from '../../api/messageNormalization';

/** Apply the membership delta once; replayed add/remove events are no-ops. */
export function applyChatReactionUpdate(
  messages: ChatMessage[],
  event: SignalRReactionUpdate,
  username: string,
): ChatMessage[] {
  if (!event.emoji || !event.username || (event.action !== 'add' && event.action !== 'remove')) return messages;
  const index = messages.findIndex(message => String(message.id) === String(event.messageId));
  if (index < 0) return messages;
  const message = messages[index];
  const reactions = message.reactions ?? [];
  const reactionIndex = reactions.findIndex(reaction => reaction.emoji === event.emoji);
  const reaction = reactions[reactionIndex];
  const present = reaction?.users.includes(event.username) ?? false;
  if ((event.action === 'add' && present) || (event.action === 'remove' && !present)) return messages;

  const nextReactions = [...reactions];
  if (event.action === 'add') {
    if (reaction) {
      nextReactions[reactionIndex] = {
        ...reaction,
        count: reaction.count + 1,
        users: [...reaction.users, event.username],
        hasReacted: event.username === username || reaction.hasReacted,
      };
    } else {
      nextReactions.push({
        emoji: event.emoji,
        count: 1,
        users: [event.username],
        hasReacted: event.username === username,
      });
    }
  } else if (reaction.count <= 1) {
    nextReactions.splice(reactionIndex, 1);
  } else {
    nextReactions[reactionIndex] = {
      ...reaction,
      count: reaction.count - 1,
      users: reaction.users.filter(user => user !== event.username),
      hasReacted: event.username === username ? false : reaction.hasReacted,
    };
  }
  const next = [...messages];
  next[index] = { ...message, reactions: nextReactions };
  return next;
}

export function updateConversationBucket(
  buckets: Record<string, ChatMessage[]>,
  identity: string,
  update: (messages: ChatMessage[]) => ChatMessage[],
): Record<string, ChatMessage[]> {
  const current = buckets[identity] ?? [];
  const next = update(current);
  return next === current ? buckets : { ...buckets, [identity]: next };
}
