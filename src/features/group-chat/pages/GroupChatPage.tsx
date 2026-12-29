import React from 'react';
import clsx from 'clsx';
import EnterpriseState from '@/components/feedback/EnterpriseState';
import RequestErrorNotice from '@/components/feedback/RequestErrorNotice';
import { useAuth } from '@/context/AuthContext';
import { useChatHub } from '@/context/ChatHubContext';
import { useI18n } from '@/context/LanguageContext';
import { useProduct } from '@/context/ProductContext';
import { useTheme } from '@/context/ThemeContext';
import { useWorkspaceExperience } from '@/context/WorkspaceExperienceContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { taskDraftFromChatMessage, type TaskDraftState } from '@/features/cross-links/crossLinks';
import { createTaskHref } from '@/features/task-management/utils/editor/createTaskIntent';
import { taskKey } from '@/features/task-management/utils/taskKey';
import { translate } from '@/i18n';
import { PendingTaskShare } from '../components/composer/PendingTaskShare';
import { ChatEmptyState } from '../components/conversations/ChatEmptyState';
import { ConversationListItem } from '../components/conversations/ConversationListItem';
import { AddMemberModal } from '../components/details/AddMemberModal';
import { ChatImageLightbox } from '../components/media/ChatImageLightbox';
import { ChatThreadPanel } from '../components/messages/ChatThreadPanel';
import { TypingIndicator } from '../components/presence/TypingIndicator';
import { ChatQuickSwitcher, type QuickSwitcherItem } from '../components/search/ChatQuickSwitcher';
import { ChatSearchResultsPanel } from '../components/search/ChatSearchResultsPanel';
import { useChatActivity } from '../context/ChatActivityContext';
import { conversationLabel, describeTypingUsers } from '../hooks/logic/conversationNaming';
import { localPinsStorageKey } from '../hooks/logic/conversationPins';
import { summarizeConversation } from '../hooks/logic/conversationSummary';
import { formatConversationTimestamp } from '../hooks/logic/conversationTimestamp';
import { buildMentionDirectory } from '../hooks/logic/mentionDirectory';
import { searchPreview } from '../hooks/logic/messagePreview';
import { useAttachMenu } from '../hooks/useAttachMenu';
import { useAuthorizationChange } from '../hooks/useAuthorizationChange';
import { useCanonicalReactions } from '../hooks/useCanonicalReactions';
import { useCdnLightbox } from '../hooks/useCdnLightbox';
import { useConversationRail, useWideDetailsPanel } from '../hooks/useChatLayout';
import { useChatNavigation } from '../hooks/useChatNavigation';
import { useChatPeople } from '../hooks/useChatPeople';
import { useChatPresence } from '../hooks/useChatPresence';
import { useChatRealtimeEvents } from '../hooks/useChatRealtimeEvents';
import { useChatSearch } from '../hooks/useChatSearch';
import { useComposerDraft } from '../hooks/useComposerDraft';
import { useConversationLoader, useRejoinChangedConversations } from '../hooks/useConversationLoader';
import { useConversationMembers, useMemberActions, useMemberLoader } from '../hooks/useConversationMembers';
import { useConversationMute } from '../hooks/useConversationMute';
import { useConversationPins } from '../hooks/useConversationPins';
import { useConversationSidebar } from '../hooks/useConversationSidebar';
import { useConversationStore } from '../hooks/useConversationStore';
import { useConversationTyping } from '../hooks/useConversationTyping';
import { useDirectChat } from '../hooks/useDirectChat';
import { useEmojiPicker } from '../hooks/useEmojiPicker';
import { useFeedScroll } from '../hooks/useFeedScroll';
import { useFeedScrollEffects } from '../hooks/useFeedScrollEffects';
import { useFileDownloads } from '../hooks/useFileDownloads';
import { useGroupDetailsPanel, useGroupProfile } from '../hooks/useGroupDetails';
import { useGroupPolls } from '../hooks/useGroupPolls';
import { useHeaderMenu } from '../hooks/useHeaderMenu';
import { useMentionPicker } from '../hooks/useMentionPicker';
import { useMessageChanges } from '../hooks/useMessageChanges';
import { useMessageComposer } from '../hooks/useMessageComposer';
import { useMessageHistory } from '../hooks/useMessageHistory';
import { useMessageIdentity } from '../hooks/useMessageIdentity';
import { useMessageMenu } from '../hooks/useMessageMenu';
import { useMessagePins } from '../hooks/useMessagePins';
import { useMessageStore } from '../hooks/useMessageStore';
import { useMessageThread } from '../hooks/useMessageThread';
import { useNewChatDialog } from '../hooks/useNewChatDialog';
import { useOverlayDismissal } from '../hooks/useOverlayDismissal';
import { useQuickSwitcher } from '../hooks/useQuickSwitcher';
import { useReactionToggle } from '../hooks/useReactionToggle';
import { useReadReceipts } from '../hooks/useReadReceipts';
import { useSharedContent } from '../hooks/useSharedContent';
import { useSharePickers } from '../hooks/useSharePickers';
import { useStableActions } from '../hooks/useStableActions';
import { useUnreadMarker } from '../hooks/useUnreadMarker';
import type { ChatGroup, ChatMessage } from '../types';
import { formatLastMessagePreview } from '../utils/messages/messageFormatting';
import { buildChatDisplayName } from '../utils/chatUserUtils';
import { CollapsedConversationRail } from './parts/CollapsedConversationRail';
import { ConversationSidebar } from './parts/ConversationSidebar';
import { DetailsAside, DetailsDrawer } from './parts/DetailsPanel';
import { EmojiPickerOverlay } from './parts/EmojiPickerOverlay';
import { MessageActionsMenu } from './parts/MessageActionsMenu';
import { MessageChangeDialogs } from './parts/MessageChangeDialogs';
import { MessageComposer } from './parts/MessageComposer';
import { MessageContent } from './parts/MessageContent';
import { FeedViewport, MessageFeed, NewMessagesButton } from './parts/MessageFeed';
import { NewChatOverlay } from './parts/NewChatOverlay';
import { NoConversationSelected } from './parts/NoConversationSelected';
import { OpenConversationHeader } from './parts/OpenConversationHeader';
import { ReplyExcerpt } from './parts/ReplyExcerpt';
import { SharePickerDialogs } from './parts/SharePickerDialogs';
import './GroupChatPage.css';

/** Focusing right away would cut off the smooth scroll that starts at the same time. */
const REPLY_FOCUS_DELAY_MS = 120;
const NOBODY = new Set<string>();

const GroupChatPage: React.FC = () => {
  const { user } = useAuth();
  const { currentProductId } = useProduct();
  const { theme } = useTheme();
  const { locale, t } = useI18n();
  const { connection, isConnected } = useChatHub();
  const { joinedGroupIds, conversationListVersion, refreshChatActivity } = useChatActivity();
  const { isRestrictedSupportUser, authorizationStatus, productRoleName } = useWorkspaceExperience();
  const isDark = theme === 'dark';
  const workspace = getWorkspaceStyles(theme);
  const productId = currentProductId ?? undefined;
  const username = user?.username || '';
  const authorized = authorizationStatus === 'authorized';
  const canUseTasks = !isRestrictedSupportUser;
  const pinsStorageKey = localPinsStorageKey(productId, username);
  const [authorizationRevision, setAuthorizationRevision] = React.useState(0);
  const [addMemberOpen, setAddMemberOpen] = React.useState(false);
  /** One people search for the new-chat dialog, the details panel and the add-member dialog. */
  const [memberSearch, setMemberSearch] = React.useState('');

  // The conversation and what belongs to it
  const navigation = useChatNavigation({ canOpenTasks: canUseTasks });
  const { requestedGroupId, requestedMessageId, shareTaskId } = navigation;
  const conversations = useConversationStore(navigation.showConversation);
  const { groups, selectedGroup, setGroups, setSelectedGroup, activeConversationIdRef, selectConversation } =
    conversations;
  const selectedGroupId = selectedGroup?.id ?? null;
  const store = useMessageStore(selectedGroupId);
  const { messages, updateMessages } = store;
  const identity = useMessageIdentity(user, username);
  const membership = useConversationMembers(selectedGroup, Number(user?.userId ?? 0));
  const { members } = membership;
  const showWideDetails = useWideDetailsPanel();
  const shared = useSharedContent({
    productId,
    groupId: selectedGroup?.id,
    messages,
    accessRevision: `${authorizationRevision}:${productRoleName}`,
    authorized,
    hidesTasks: isRestrictedSupportUser,
  });
  const typingByGroup = useConversationTyping(connection, isConnected, username, productId);
  const lightbox = useCdnLightbox();
  const rail = useConversationRail(selectedGroupId);
  const messageChanges = useMessageChanges(connection, updateMessages);
  const pins = useMessagePins(connection, selectedGroup?.id, messages);
  const toggleMute = useConversationMute(connection, conversations.patchConversation);
  const reactions = useCanonicalReactions({
    scope: `${user?.userId}:${currentProductId}`,
    identity: store.selectedIdentity,
    connected: isConnected,
    username,
    messages,
    update: updateMessages,
    denied: () => {
      store.clearMessages(store.selectedIdentity);
      store.setFailure({ status: 403 });
    },
  });
  const downloads = useFileDownloads();
  const details = useGroupDetailsPanel(selectedGroupId);
  const headerMenu = useHeaderMenu(selectedGroupId);

  // The composer and the overlays that open from it or from a message
  const { people, clear: clearPeople } = useChatPeople(productId, username, authorizationRevision);
  const pickers = useSharePickers(productId, isRestrictedSupportUser);
  const { addPoll } = useGroupPolls(selectedGroup, productId);
  const draft = useComposerDraft(store.selectedIdentity);
  const mentions = useMentionPicker(members);
  const attachMenu = useAttachMenu(selectedGroupId);
  const emojiPicker = useEmojiPicker();
  const messageMenu = useMessageMenu(selectedGroupId, messages, emojiPicker.close);

  // The conversation list
  const sidebar = useConversationSidebar({
    productId,
    groups,
    people,
    username,
    messagesByConversation: store.messagesByConversation,
  });
  const startDirectChat = useDirectChat({
    productId,
    username,
    store: conversations,
    onStart: sidebar.clearSearch,
  });
  const newChat = useNewChatDialog({
    productId,
    pinsStorageKey,
    username,
    authorized,
    people,
    setMemberSearch,
    store: conversations,
    startDirectChat,
  });
  const conversationPins = useConversationPins(productId, pinsStorageKey, conversations);
  const conversationLoader = useConversationLoader({
    productId,
    pinsStorageKey,
    joinedGroupIds,
    listVersion: conversationListVersion,
    requestedGroupId,
    store: conversations,
  });
  const { retry: reloadConversations } = conversationLoader;
  useAuthorizationChange(
    productId,
    React.useCallback(() => {
      clearPeople();
      setAuthorizationRevision(current => current + 1);
      reloadConversations();
    }, [clearPeople, reloadConversations]),
  );

  // Reading and receiving messages. The order of these hooks is the order in which their effects run.
  const feed = useFeedScroll(selectedGroupId);
  const receipts = useReadReceipts({ store: conversations, feed, refreshChatActivity });
  const presence = useChatPresence(connection, isConnected, joinedGroupIds);
  const { statusOf } = presence;
  useRejoinChangedConversations(groups, joinedGroupIds, refreshChatActivity);

  const { hide: hideDetails } = details;
  const { hide: hideMentions } = mentions;
  const { hide: hidePickers } = pickers;
  const { close: closeEmojiPicker } = emojiPicker;
  const { close: closeMessageMenu } = messageMenu;
  const { reset: resetMembership } = membership;
  const { reset: resetShared } = shared;
  const { setReplyingTo } = draft;
  const { setOpen: setCodeOpen } = draft.code;
  const leavePreviousConversation = React.useCallback(() => {
    hideDetails();
    setReplyingTo(null);
    hideMentions();
    closeEmojiPicker();
    closeMessageMenu();
    setCodeOpen(false);
    hidePickers();
    resetMembership();
    resetShared();
  }, [
    closeEmojiPicker,
    closeMessageMenu,
    hideDetails,
    hideMentions,
    hidePickers,
    resetMembership,
    resetShared,
    setCodeOpen,
    setReplyingTo,
  ]);
  const history = useMessageHistory({
    conversations,
    store,
    reactions,
    feed,
    receipts,
    mergeServerMessages: identity.mergeServerMessages,
    requestedMessageId,
    reloadOn: { username, connection, isConnected },
    onOpen: leavePreviousConversation,
    loadSharedContent: shared.load,
  });
  useMemberLoader({
    selectedGroup,
    username,
    listVersion: conversationListVersion,
    isConnected,
    membership,
    activeConversationIdRef,
  });
  useChatRealtimeEvents({
    connection,
    user,
    username,
    conversations,
    store,
    invalidateReaction: reactions.invalidate,
    identity,
    feed,
    receipts,
    refreshMessages: history.refresh,
    reloadSharedItems: shared.reloadWork,
    addPoll,
  });
  useFeedScrollEffects({
    activeConversationIdRef,
    feed,
    markRead: receipts.markRead,
    messages,
    requestedGroupId,
    selectedGroupId,
  });

  const composer = useMessageComposer({
    productId,
    connection,
    isConnected,
    sender: { user, username },
    canShareTasks: canUseTasks,
    conversations,
    store,
    identity,
    history,
    shared,
    feed,
    draft,
    mentions,
    attachMenu,
    pickers,
    emojiPicker,
  });
  const { sending } = composer;
  const toggleReaction = useReactionToggle({
    selectedGroupId,
    refreshMessages: history.refresh,
    invalidateReaction: reactions.invalidate,
    onToggled: closeEmojiPicker,
  });

  // Side panels: thread, search results and details take turns
  const thread = useMessageThread(messages, selectedGroupId, details.open);
  const { scrollToMessage } = feed;
  const search = useChatSearch({
    productId,
    selectedGroupId,
    requestedGroupId,
    messages,
    people,
    sidePanelOpen: details.open || thread.rootId !== null,
    scrollToMessage,
    showMessage: navigation.showMessage,
  });
  const switcher = useQuickSwitcher();
  useOverlayDismissal({ messageMenu, emojiPicker, attachMenu, onEscape: search.close });
  const unreadMarkerId = useUnreadMarker({
    groupId: selectedGroup?.id,
    unreadCount: selectedGroup ? sidebar.unreadCountOf(selectedGroup.id) : 0,
    messages,
    loading: history.loading,
    isOwn: identity.isMessageOwn,
  });

  const openSearch = () => {
    hideDetails();
    thread.close();
    search.show();
  };
  const openThread = (messageId: string) => {
    hideDetails();
    closeMessageMenu();
    thread.open(messageId);
  };
  const returnToConversationList = () => {
    setSelectedGroup(null);
    hideDetails();
    search.close();
    navigation.showConversationList();
  };

  const { addMember, removeMember } = useMemberActions({
    selectedGroup,
    currentUserId: Number(user?.userId ?? 0),
    dialogScope: () => `${currentProductId}:${selectedGroup?.id}`,
    membership,
  });
  const profile = useGroupProfile({
    productId,
    selectedGroup,
    patchConversation: conversations.patchConversation,
    addSharedFile: shared.addFile,
    onDeleted: groupId => {
      setGroups(current => current.filter(group => group.id !== groupId));
      returnToConversationList();
    },
  });

  const mentionDirectory = React.useMemo(() => buildMentionDirectory([...people, ...members]), [members, people]);
  const switcherConversations = React.useMemo(
    () => groups.map(group => ({ group, label: conversationLabel(group, username, people) })),
    [groups, people, username],
  );
  const openLightbox = (fileId: number, fileName: string) => void lightbox.openLightbox(fileId, fileName);

  const startReply = (message: ChatMessage) => {
    setReplyingTo(message);
    closeMessageMenu();
    feed.scrollToEndAfterRender('smooth');
    window.setTimeout(() => draft.inputRef.current?.focus(), REPLY_FOCUS_DELAY_MS);
  };
  const openReactionPicker = (messageId: string, anchor?: HTMLElement | { x: number; y: number }) => {
    // From the message menu there is no button to return to, only what opened the menu.
    emojiPicker.toggleForReaction(
      messageId,
      anchor,
      anchor instanceof HTMLElement ? anchor : messageMenu.openerRef.current,
    );
    closeMessageMenu();
  };
  const handleEmojiSelect = (emoji: string) => {
    emojiPicker.remember(emoji);
    const reactingTo = emojiPicker.picker?.messageId;
    const target = reactingTo && messages.find(message => message.id === reactingTo);
    if (target) void toggleReaction(target, emoji);
    if (!reactingTo) composer.editing.insertEmoji(emoji);
    closeEmojiPicker();
  };
  const createTaskFrom = (message: ChatMessage) => {
    if (!currentProductId) return;
    const state: TaskDraftState = {
      taskDraft: taskDraftFromChatMessage(message, {
        groupName: selectedGroup?.name,
        origin: window.location.origin,
        tr: locale.startsWith('tr'),
      }),
    };
    navigation.navigate(createTaskHref(currentProductId), { state });
  };

  const renderContent = (message: ChatMessage) => (
    <MessageContent
      message={message}
      isDark={isDark}
      textContext={{ mentionDirectory, linkTasks: canUseTasks, locale, navigate: navigation.navigate }}
      onOpenTask={rowActions.openTask}
      onOpenTicket={rowActions.openTicket}
      onOpenLightbox={openLightbox}
    />
  );
  // Message rows are memoized, so their actions must keep their identity.
  const rowActions = useStableActions({
    registerElement: feed.registerRow,
    openContextMenu: messageMenu.openFromPointer,
    openContextMenuFromKeyboard: messageMenu.openFromKeyboard,
    openEmojiPicker: openReactionPicker,
    openActions: messageMenu.openFromButton,
    startReply,
    toggleReaction: (message: ChatMessage, emoji: string) => void toggleReaction(message, emoji),
    scrollToMessage,
    openThread,
    createTask: createTaskFrom,
    discard: sending.discard,
    retry: (message: ChatMessage) => void sending.retry(message),
    download: (fileId: number, fileName: string) => void downloads.download(fileId, fileName),
    openLightbox,
    openTask: navigation.openTask,
    openTicket: navigation.openTicket,
    renderContent,
    renderReplyExcerpt: (text: string): React.ReactNode => <ReplyExcerpt text={text} locale={locale} />,
  });

  const renderConversation = (group: ChatGroup) => {
    const { groupId: loadedGroupId, users: loadedUsers } = membership.loaded;
    const hasLoadedMembers = selectedGroupId === group.id && loadedGroupId === group.id && loadedUsers.length > 0;
    return (
      <ConversationListItem
        key={group.id}
        group={group}
        allUsers={people}
        previewUsers={hasLoadedMembers ? loadedUsers : (group.users ?? [])}
        unreadCount={sidebar.unreadCountOf(group.id)}
        isSelected={selectedGroupId === group.id}
        isDark={isDark}
        isPinBusy={conversationPins.busyConversationId === group.id}
        locale={locale}
        username={username}
        presenceStatuses={presence.statuses}
        presenceHydrated={presence.hydrated}
        typingUsers={typingByGroup.get(group.id) ?? NOBODY}
        buildDisplayName={buildChatDisplayName}
        formatLastMessagePreview={message => formatLastMessagePreview(message, locale)}
        formatTimestamp={value => formatConversationTimestamp(value, locale)}
        onSelect={selectConversation}
        onTogglePin={target => void conversationPins.togglePin(target)}
        onToggleMute={pins.available ? target => void toggleMute(target) : undefined}
        onMarkRead={target => receipts.markReadNow(target.id)}
      />
    );
  };
  const chooseSwitcherItem = (item: QuickSwitcherItem) => {
    switcher.close();
    if (item.kind === 'conversation') selectConversation(item.group);
    else if (item.kind === 'person') void startDirectChat(item.person);
    else navigation.showMessage(item.result.groupId, item.result.id);
  };

  if (!user || !productId) {
    return (
      <div className="flex items-center justify-center h-screen text-lg text-gray-500 dark:text-slate-400">
        {t('ui.groupChatPage.selectProductAndUser')}
      </div>
    );
  }
  if (conversationLoader.failure)
    return (
      <RequestErrorNotice source="chat" status={conversationLoader.failure.status} onRetry={reloadConversations} />
    );
  if (conversationLoader.loading && groups.length === 0)
    return <EnterpriseState variant="loading" title={t('common.loading')} />;

  const summary = selectedGroup && summarizeConversation(selectedGroup, members, username, presence, locale);
  const typingParticipants = describeTypingUsers(typingByGroup.get(selectedGroupId ?? 0) ?? NOBODY, username, [
    ...(selectedGroup?.users ?? []),
    ...membership.loaded.users,
    ...people,
  ]);
  const connectionNotice = isConnected
    ? null
    : translate(
        locale,
        connection?.state === 'Reconnecting' ? 'chatConversation.reconnecting' : 'chatConversation.offline',
      );
  const toggleSelectedMute = pins.available && selectedGroup ? () => void toggleMute(selectedGroup) : undefined;
  const detailsProps = selectedGroup &&
    summary && {
      group: selectedGroup,
      summary,
      username,
      panel: details,
      profile,
      membership,
      memberSearch,
      onMemberSearchChange: setMemberSearch,
      onAddMember: () => setAddMemberOpen(true),
      onRemoveMember: removeMember,
      presence,
      shared,
      pinnedMessages: pins.shownInDetails,
      downloads,
      navigation,
      onOpenLightbox: openLightbox,
      onScrollToMessage: scrollToMessage,
      onStartDirectChat: startDirectChat,
      onSearchMessages: openSearch,
      onToggleMute: toggleSelectedMute,
    };

  const emptyFeed =
    groups.length === 0 ? (
      <ChatEmptyState
        locale={locale}
        onNewMessage={() => newChat.show('direct')}
        onNewChannel={() => newChat.show('channel')}
        onInviteTeam={membership.isAdmin ? () => navigation.navigate(`/crm/products/${productId}`) : undefined}
      />
    ) : (
      <NoConversationSelected />
    );

  return (
    <>
      {shareTaskId !== null && canUseTasks && (
        <PendingTaskShare
          taskLabel={taskKey(shareTaskId)}
          conversationName={selectedGroup?.name || null}
          locale={locale}
          onCancel={navigation.dismissTaskShare}
          onShare={async () => {
            const sent = await composer.sharing.shareTask({ taskId: shareTaskId });
            if (sent) navigation.dismissTaskShare();
            return sent;
          }}
        />
      )}
      <div
        className={clsx(
          'taskrite-chat-workspace relative flex h-[calc(100dvh-3.5rem)] min-h-0 w-full overflow-hidden',
          workspace.pageBg,
        )}
      >
        {selectedGroup && (
          <CollapsedConversationRail
            selectedId={selectedGroup.id}
            rail={rail}
            sidebar={sidebar}
            people={people}
            username={username}
            onSelect={selectConversation}
          />
        )}
        <ConversationSidebar
          sidebar={sidebar}
          hasSelection={selectedGroup !== null}
          railExpanded={rail.expanded}
          statusOf={statusOf}
          onNewChat={newChat.show}
          onSearchMessages={switcher.show}
          onStartDirectChat={person => void startDirectChat(person)}
          renderConversation={renderConversation}
        />

        <div
          className={clsx(
            'relative min-w-0 flex-1 flex-col',
            selectedGroup ? 'flex' : 'hidden md:flex',
            workspace.pageBg,
          )}
        >
          {selectedGroup && summary && (
            <OpenConversationHeader
              group={selectedGroup}
              summary={summary}
              members={members}
              people={people}
              statusOf={statusOf}
              menu={headerMenu}
              search={search}
              details={details}
              shared={shared}
              pins={pins}
              pinBusy={conversationPins.busyConversationId === selectedGroup.id}
              connectionNotice={connectionNotice}
              onBack={returnToConversationList}
              onOpenSearch={openSearch}
              onTogglePin={() => void conversationPins.togglePin(selectedGroup)}
              onToggleMute={toggleSelectedMute}
              onScrollToMessage={scrollToMessage}
            />
          )}
          <div className="flex min-h-0 min-w-0 flex-1">
            <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
              <FeedViewport feed={feed} onScroll={history.handleScroll} onDismissMenu={closeMessageMenu}>
                {selectedGroup ? (
                  <MessageFeed
                    store={store}
                    history={history}
                    identity={identity}
                    thread={thread}
                    search={search}
                    highlightedMessageId={feed.highlightedMessageId}
                    unreadMarkerId={unreadMarkerId}
                    menuMessageId={messageMenu.menu?.messageId}
                    reactingMessageId={emojiPicker.picker?.messageId}
                    statusOf={statusOf}
                    fileDownloadState={downloads.states}
                    sending={sending.sending}
                    allowTasks={canUseTasks}
                    mentionDirectory={mentionDirectory}
                    actions={rowActions}
                  />
                ) : (
                  emptyFeed
                )}
              </FeedViewport>
              {selectedGroup && feed.newBelowCount > 0 && (
                <NewMessagesButton
                  count={feed.newBelowCount}
                  onClick={() => {
                    feed.clearNewBelow();
                    feed.scrollToEnd('smooth');
                    receipts.markRead(selectedGroup.id, { immediate: true });
                  }}
                />
              )}
              {selectedGroup && typingParticipants.length > 0 && (
                <div className="mx-auto w-full chat-reading-rail">
                  <TypingIndicator participants={typingParticipants} isDark={isDark} locale={locale} />
                </div>
              )}
              {summary && <MessageComposer conversationTitle={summary.title} composer={composer} />}
            </div>

            {selectedGroup && search.open && (
              <ChatSearchResultsPanel
                search={search.server}
                locale={locale}
                isDark={isDark}
                currentGroupId={selectedGroup.id}
                formatPreview={text => searchPreview(text, locale)}
                conversationName={(groupId, fallback) => {
                  const group = groups.find(candidate => candidate.id === groupId);
                  return group ? conversationLabel(group, username, people) : `# ${fallback}`;
                }}
                onOpen={search.openResult}
                onClose={search.close}
              />
            )}
            {selectedGroup && thread.rootId && (
              <ChatThreadPanel
                root={thread.root}
                replies={thread.replies}
                locale={locale}
                isDark={isDark}
                sending={sending.sending}
                renderContent={renderContent}
                onSend={async (text, alsoToChannel) =>
                  thread.root ? sending.sendThreadReply(text, thread.root, !alsoToChannel) : false
                }
                onJumpToMessage={scrollToMessage}
                onClose={thread.close}
              />
            )}
            {detailsProps && <DetailsAside {...detailsProps} />}
            <MessageActionsMenu
              menu={messageMenu}
              isOwn={identity.isMessageOwn}
              canCreateTask={canUseTasks}
              pinnedIds={pins.available ? pins.pinnedIds : undefined}
              onReply={startReply}
              onReact={openReactionPicker}
              onOpenThread={openThread}
              onTogglePin={messageId => void pins.toggle(messageId)}
              onCreateTask={createTaskFrom}
              onEdit={messageChanges.startEdit}
              onDelete={messageChanges.startDelete}
            />
            <MessageChangeDialogs changes={messageChanges} />
          </div>
        </div>
        {selectedGroup && (
          <SharePickerDialogs pickers={pickers} sharing={composer.sharing} canShareTasks={canUseTasks} />
        )}
        {switcher.open && (
          <ChatQuickSwitcher
            locale={locale}
            productId={productId}
            initialQuery={switcher.initialQuery}
            conversations={switcherConversations}
            people={people.filter(person => person.username !== username)}
            formatPreview={text => searchPreview(text, locale)}
            onChoose={chooseSwitcherItem}
            onClose={switcher.close}
          />
        )}
        {newChat.open && (
          <NewChatOverlay
            newChat={newChat}
            people={people}
            groups={groups}
            username={username}
            memberSearch={memberSearch}
            onMemberSearchChange={setMemberSearch}
            statusOf={statusOf}
            onOpenConversation={selectConversation}
          />
        )}
        {detailsProps && details.open && !showWideDetails && <DetailsDrawer {...detailsProps} />}
        {addMemberOpen && selectedGroup && (
          <AddMemberModal
            allUsers={people}
            selectedGroupUsers={members}
            presenceStatuses={presence.statuses}
            presenceHydrated={presence.hydrated}
            search={memberSearch}
            isDark={isDark}
            locale={locale}
            t={t}
            onSearchChange={setMemberSearch}
            onClose={() => {
              setAddMemberOpen(false);
              setMemberSearch('');
            }}
            onAddMember={async userId => {
              if (!(await addMember(userId))) return;
              setAddMemberOpen(false);
              setMemberSearch('');
            }}
          />
        )}
        <EmojiPickerOverlay emojiPicker={emojiPicker} onSelect={handleEmojiSelect} />
        {lightbox.lightboxUrl && (
          <ChatImageLightbox
            lightboxUrl={lightbox.lightboxUrl}
            lightboxName={lightbox.lightboxName}
            locale={locale}
            t={t}
            closeLightbox={lightbox.closeLightbox}
          />
        )}
      </div>
    </>
  );
};

export default GroupChatPage;
