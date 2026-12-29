import type React from 'react';
import type { ChatGroup, ChatMessage, ChatUserSummary } from '../../types';
import { detailsViewForTab, tabForDetailsView } from '../../utils/details/detailsView';
import type { PresenceStatus } from '../../utils/presence/presenceState';
import type { SharedKind } from '../media/SharedItemsView';
import type { ConversationDetailsContentProps } from './ConversationDetails';

export type GroupInfoTab =
  'overview' | 'members' | 'pinned' | 'tasks' | 'tickets' | 'files' | 'photos' | 'links' | 'activity' | 'documents';

/** What the chat page passes to the details, whether they show as a side panel or as a drawer. */
export type GroupInfoCommonProps = {
  group: ChatGroup;
  tab: GroupInfoTab;
  isDark: boolean;
  locale: string;
  currentUsername: string;
  isEditingGroupName: boolean;
  editedGroupName: string;
  memberSearch: string;
  conversationDescriptor: string;
  groupUsers: ChatUserSummary[];
  onlineUsers: Set<string>;
  presenceStatuses: Map<string, PresenceStatus>;
  presenceHydrated: boolean;
  pinnedMessages: ChatMessage[];
  activityItems: ChatMessage[];
  fileDownloadState: Record<number, 'idle' | 'loading' | 'error'>;
  formatFileSize: (size: number | string | undefined) => string;
  formatMessagePreview: (message: string) => string;
  onTabChange: (tab: GroupInfoTab) => void;
  onClose: () => void;
  onEditedGroupNameChange: (value: string) => void;
  onSaveGroupName: () => void | Promise<void>;
  onCancelEditGroupName?: () => void;
  groupPhotoUploading?: boolean;
  onUploadGroupPhoto?: (file: File) => void | Promise<void>;
  onRemoveGroupPhoto?: () => void | Promise<void>;
  onMemberSearchChange: (value: string) => void;
  onShowAddMember: () => void;
  onRemoveMember: (userId: number) => void | Promise<void>;
  onStartDirectChat?: (targetUser: { id: number; username: string }) => void;
  onOpenTask: (taskId: number) => void;
  onOpenTicket: (ticketId: number) => void;
  onDownloadFile: (fileId: number, fileName: string) => void | Promise<void>;
  onOpenLightbox: (fileId: number, fileName: string) => void | Promise<void>;
  onScrollToMessage?: (messageId: string) => void;
  /** Opens find-in-conversation. */
  onSearchMessages?: () => void;
  onToggleMute?: () => void;
  onSaveDescription?: (text: string) => Promise<boolean>;
  onDeleteGroup?: () => Promise<boolean>;
  /** Renders shared work, files or links inside the details panel's tab. */
  renderShared?: (kind: SharedKind) => React.ReactNode;
};

type HostSpecificProps = 'canManage' | 'onStartEditName' | 'workCount' | 'fileCount' | 'linkedTasks' | 'recentFiles';

/** The part of the details content that the side panel and the drawer fill in the same way. */
export function commonDetailsProps(
  props: GroupInfoCommonProps,
): Omit<ConversationDetailsContentProps, HostSpecificProps> {
  return {
    group: props.group,
    view: detailsViewForTab(props.tab),
    locale: props.locale,
    isDark: props.isDark,
    currentUsername: props.currentUsername,
    groupUsers: props.groupUsers,
    onlineUsers: props.onlineUsers,
    presenceStatuses: props.presenceStatuses,
    presenceHydrated: props.presenceHydrated,
    pinnedMessages: props.pinnedMessages,
    isEditingName: props.isEditingGroupName,
    editedName: props.editedGroupName,
    photoUploading: props.groupPhotoUploading,
    memberSearch: props.memberSearch,
    formatPreview: props.formatMessagePreview,
    onViewChange: view => props.onTabChange(tabForDetailsView(view)),
    onClose: props.onClose,
    onEditedNameChange: props.onEditedGroupNameChange,
    onSaveName: props.onSaveGroupName,
    onCancelEditName: props.onCancelEditGroupName,
    onUploadPhoto: props.onUploadGroupPhoto,
    onRemovePhoto: props.onRemoveGroupPhoto,
    onMemberSearchChange: props.onMemberSearchChange,
    onShowAddMember: props.onShowAddMember,
    onStartDirectChat: props.onStartDirectChat,
    onRemoveMember: props.onRemoveMember,
    onScrollToMessage: props.onScrollToMessage,
    onSearchMessages: props.onSearchMessages,
    onToggleMute: props.onToggleMute,
    onOpenTask: props.onOpenTask,
    onSaveDescription: props.onSaveDescription,
    onDeleteGroup: props.onDeleteGroup,
    renderShared: props.renderShared,
  };
}
