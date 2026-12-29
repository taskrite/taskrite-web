import type { HubConnection } from '@microsoft/signalr';
import type { User } from '@/context/AuthContext';
import type { AttachMenu } from './useAttachMenu';
import { useAttachmentUpload } from './useAttachmentUpload';
import type { ComposerDraft } from './useComposerDraft';
import { useComposerEditing } from './useComposerEditing';
import type { ConversationStore } from './useConversationStore';
import type { EmojiPicker } from './useEmojiPicker';
import type { FeedScroll } from './useFeedScroll';
import type { MentionPicker } from './useMentionPicker';
import type { MessageHistory } from './useMessageHistory';
import type { MessageIdentity } from './useMessageIdentity';
import { useMessageSending } from './useMessageSending';
import type { MessageStore } from './useMessageStore';
import type { SharedContent } from './useSharedContent';
import type { SharePicker, SharePickers } from './useSharePickers';
import { useTypingSignal } from './useTypingSignal';
import { useWorkItemSharing } from './useWorkItemSharing';

type MessageComposerOptions = {
  productId: number | undefined;
  connection: HubConnection | null;
  isConnected: boolean;
  sender: { user: User | null; username: string };
  canShareTasks: boolean;
  conversations: ConversationStore;
  store: MessageStore;
  identity: MessageIdentity;
  history: MessageHistory;
  shared: SharedContent;
  feed: FeedScroll;
  draft: ComposerDraft;
  mentions: MentionPicker;
  attachMenu: AttachMenu;
  pickers: SharePickers;
  emojiPicker: EmojiPicker;
};

/** Everything the composer of the open conversation can do: write, send, upload, and share work items. */
export function useMessageComposer({
  productId,
  connection,
  isConnected,
  sender,
  canShareTasks,
  conversations,
  store,
  identity: { dedupeMessages },
  history,
  shared,
  feed: { scrollToEndAfterRender },
  draft,
  mentions,
  attachMenu,
  pickers,
  emojiPicker,
}: MessageComposerOptions) {
  const selectedGroup = conversations.selectedGroup;
  const { signalTyping, stopTyping } = useTypingSignal(connection, isConnected, selectedGroup?.id ?? null);
  const sending = useMessageSending({
    sender,
    conversations,
    store,
    dedupeMessages,
    draft,
    stopTyping,
    scrollToEndAfterRender,
    refreshMessages: history.refresh,
  });
  const attachment = useAttachmentUpload({
    productId,
    sender,
    conversations,
    store,
    dedupeMessages,
    scrollToEndAfterRender,
    publish: sending.publish,
    addSharedFile: shared.addFile,
  });
  const sharing = useWorkItemSharing({
    selectedGroup,
    canShareTasks,
    pickers,
    refreshMessages: history.refresh,
    reloadSharedItems: shared.reloadWork,
  });

  const openPicker = (picker: SharePicker) => {
    attachMenu.close();
    pickers.show(picker);
    draft.code.setOpen(false);
    emojiPicker.close();
  };
  const openEmojiPicker = (anchor: HTMLElement) => {
    mentions.hide();
    emojiPicker.openForComposer(anchor);
  };
  const editing = useComposerEditing({
    draft,
    mentions,
    signalTyping,
    canShareTasks,
    openPicker,
    send: () => void sending.sendDraft(),
  });

  return {
    canShareTasks,
    draft,
    mentions,
    attachMenu,
    editing,
    sending,
    attachment,
    sharing,
    openPicker,
    openEmojiPicker,
    closeEmojiPicker: emojiPicker.close,
  };
}

export type MessageComposerState = ReturnType<typeof useMessageComposer>;
