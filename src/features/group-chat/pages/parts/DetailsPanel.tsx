import React from 'react';
import { useI18n } from '@/context/LanguageContext';
import { useProduct } from '@/context/ProductContext';
import { useTheme } from '@/context/ThemeContext';
import { getApiErrorMessage } from '@/lib/api/apiErrors';
import { GroupInfoAside } from '../../components/details/GroupInfoAside';
import { GroupInfoDrawer } from '../../components/details/GroupInfoDrawer';
import { CdnImage } from '../../components/media/CdnImage';
import { SharedItemsView, type SharedKind } from '../../components/media/SharedItemsView';
import type { ConversationSummary } from '../../hooks/logic/conversationSummary';
import { fileSizeLabel } from '../../hooks/logic/messagePreview';
import type { ChatNavigation } from '../../hooks/useChatNavigation';
import type { ChatPresence } from '../../hooks/useChatPresence';
import type { ConversationMembers } from '../../hooks/useConversationMembers';
import type { FileDownloads } from '../../hooks/useFileDownloads';
import type { GroupDetailsPanel, GroupProfile } from '../../hooks/useGroupDetails';
import type { SharedContent } from '../../hooks/useSharedContent';
import type { ChatGroup, ChatMessage } from '../../types';
import { formatLastMessagePreview, getReadableFileType, isImageMimeType } from '../../utils/messages/messageFormatting';

export type DetailsPanelProps = {
  group: ChatGroup;
  summary: ConversationSummary;
  username: string;
  panel: GroupDetailsPanel;
  profile: GroupProfile;
  membership: ConversationMembers;
  memberSearch: string;
  onMemberSearchChange: (search: string) => void;
  onAddMember: () => void;
  onRemoveMember: (userId: number) => void | Promise<void>;
  presence: ChatPresence;
  shared: SharedContent;
  pinnedMessages: ChatMessage[];
  downloads: FileDownloads;
  navigation: Pick<ChatNavigation, 'openTask' | 'openTicket'>;
  onOpenLightbox: (fileId: number, fileName: string) => void;
  onScrollToMessage: (messageId: string) => void;
  onStartDirectChat: (person: { id: number; username: string }) => void;
  onSearchMessages: () => void;
  onToggleMute: (() => void) | undefined;
};

type SharedItemsProps = Pick<
  DetailsPanelProps,
  'shared' | 'group' | 'downloads' | 'navigation' | 'onOpenLightbox' | 'onScrollToMessage'
> & { kind: SharedKind };

/** Tasks, tickets, files or links of the conversation, inside a tab of the details panel. */
const SharedItems: React.FC<SharedItemsProps> = ({
  kind,
  shared,
  group,
  downloads,
  navigation,
  onOpenLightbox,
  onScrollToMessage,
}) => {
  const { locale } = useI18n();
  const { theme } = useTheme();
  return (
    <SharedItemsView
      kind={kind}
      taskItems={shared.connectedTasks}
      ticketItems={shared.connectedTickets}
      fileItems={shared.connectedFiles}
      linkItems={shared.connectedLinks}
      fileDownloadState={downloads.states}
      isDark={theme === 'dark'}
      locale={locale}
      CdnImage={CdnImage}
      isImageMimeType={isImageMimeType}
      getReadableFileType={getReadableFileType}
      formatFileSize={size => fileSizeLabel(size, locale)}
      onOpenTask={navigation.openTask}
      onOpenTicket={navigation.openTicket}
      onOpenLightbox={onOpenLightbox}
      onDownloadFile={downloads.download}
      workError={
        shared.workError ? getApiErrorMessage(shared.workError, { locale, operation: 'message.send' }) : undefined
      }
      workLoading={shared.workLoading}
      onRetryWork={() => void shared.reloadWork(group.id)}
      onScrollToMessage={onScrollToMessage}
    />
  );
};

/** What the panel shows the same way in its column and in its drawer. */
function useCommonDetails(props: DetailsPanelProps) {
  const { group, summary, username, panel, profile, membership, presence, shared, downloads, navigation } = props;
  const { locale } = useI18n();
  const { theme } = useTheme();

  const saveName = async () => {
    if (await profile.rename(panel.editedName)) panel.setEditingName(false);
  };

  return {
    group,
    locale,
    isDark: theme === 'dark',
    tab: panel.tab,
    onTabChange: panel.setTab,
    onClose: panel.hide,
    conversationDescriptor: summary.descriptor,
    isEditingGroupName: panel.editingName,
    editedGroupName: panel.editedName,
    onEditedGroupNameChange: panel.setEditedName,
    onSaveGroupName: saveName,
    onCancelEditGroupName: panel.cancelEditingName,
    groupPhotoUploading: profile.photoUploading,
    onUploadGroupPhoto: profile.uploadPhoto,
    onRemoveGroupPhoto: profile.removePhoto,
    onSaveDescription: profile.saveDescription,
    onDeleteGroup: profile.deleteGroup,
    currentUsername: username,
    groupUsers: membership.members,
    memberSearch: props.memberSearch,
    onMemberSearchChange: props.onMemberSearchChange,
    onShowAddMember: props.onAddMember,
    onRemoveMember: props.onRemoveMember,
    onlineUsers: presence.onlineUsers,
    presenceStatuses: presence.statuses,
    presenceHydrated: presence.hydrated,
    pinnedMessages: props.pinnedMessages,
    activityItems: shared.recentActivity,
    formatMessagePreview: (message: string) => formatLastMessagePreview(message, locale),
    formatFileSize: (size: number | string | undefined) => fileSizeLabel(size, locale),
    fileDownloadState: downloads.states,
    onDownloadFile: downloads.download,
    onOpenLightbox: props.onOpenLightbox,
    onOpenTask: navigation.openTask,
    onOpenTicket: navigation.openTicket,
    onSearchMessages: props.onSearchMessages,
    onToggleMute: props.onToggleMute,
    renderShared: (kind: SharedKind) => (
      <SharedItems
        kind={kind}
        shared={shared}
        group={group}
        downloads={downloads}
        navigation={navigation}
        onOpenLightbox={props.onOpenLightbox}
        onScrollToMessage={props.onScrollToMessage}
      />
    ),
  };
}

/** The details panel as a column beside the messages, on wide screens. */
export const DetailsAside: React.FC<DetailsPanelProps> = props => {
  const { group, panel, membership, shared, onStartDirectChat, onScrollToMessage } = props;
  return (
    <GroupInfoAside
      {...useCommonDetails(props)}
      active={panel.open}
      canManageGroup={membership.canManage}
      taskItems={shared.connectedTasks}
      ticketItems={shared.connectedTickets}
      fileItems={shared.connectedFiles}
      getReadableFileType={getReadableFileType}
      onStartEditGroupName={() => {
        panel.setTab('overview');
        panel.startEditingName(group.name);
      }}
      onStartDirectChat={onStartDirectChat}
      onScrollToMessage={onScrollToMessage}
    />
  );
};

/** The details panel as a drawer over the messages; what leads back to the messages closes it. */
export const DetailsDrawer: React.FC<DetailsPanelProps> = props => {
  const { group, summary, panel, membership, shared, onStartDirectChat, onScrollToMessage } = props;
  const { locale, t } = useI18n();
  const { currentProduct } = useProduct();
  return (
    <GroupInfoDrawer
      {...useCommonDetails(props)}
      currentProduct={currentProduct}
      isAdmin={membership.isAdmin}
      conversationHasPresence={summary.hasPresence}
      directTarget={summary.directTarget}
      sharedTasks={shared.tasks}
      sharedTickets={shared.tickets}
      sharedLinks={shared.links}
      sharedDocs={shared.documents}
      sharedPhotos={shared.photos}
      loadingSharedConversationItems={shared.workLoading}
      sharedItemsError={
        shared.workError ? getApiErrorMessage(shared.workError, { locale, operation: 'message.send' }) : undefined
      }
      onRetrySharedItems={() => void shared.reloadWork(group.id)}
      CdnImage={CdnImage}
      t={t}
      onEditGroupName={() => panel.startEditingName(group.name)}
      onStartDirectChat={person => {
        panel.hide();
        onStartDirectChat(person);
      }}
      onScrollToMessage={messageId => {
        panel.hide();
        onScrollToMessage(messageId);
      }}
    />
  );
};
