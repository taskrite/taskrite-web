import type { ChatGroup, ChatMessage, ChatUserSummary } from '../../../types';
import { chatPanelText } from '../../../utils/chatPanelText';
import { isGroupCreator, sortMembersByPresence } from '../../../utils/details/conversationMembers';
import type { PresenceStatus } from '../../../utils/presence/presenceState';
import type { SharedKind } from '../../media/SharedItemsView';
import { DetailsSection } from '../DetailsSection';
import { MemberList, type MemberActions } from '../MemberList';
import { DeleteGroupControl } from './DeleteGroupControl';
import { DetailsAbout } from './DetailsAbout';
import { DetailsHero, type NameEditing, type PhotoEditing } from './DetailsHero';
import { DetailsLinkedTasks, type DetailsLinkedTask } from './DetailsLinkedTasks';
import { DetailsQuickActions } from './DetailsQuickActions';
import { DetailsRecentFiles, type DetailsRecentFile } from './DetailsRecentFiles';
import { DetailsStats } from './DetailsStats';
import { MuteToggle } from './MuteToggle';
import { PinnedPreview } from './PinnedPreview';

const PREVIEW_MEMBERS = 5;
const PREVIEW_PINS = 3;

export type DetailsOverviewProps = NameEditing &
  PhotoEditing &
  MemberActions & {
    group: ChatGroup;
    locale: string;
    isDark: boolean;
    canManage: boolean;
    currentUsername: string;
    groupUsers: ChatUserSummary[];
    onlineUsers: Set<string>;
    presenceStatuses: Map<string, PresenceStatus>;
    presenceHydrated: boolean;
    workCount: number | string;
    fileCount: number | string;
    pinnedMessages: ChatMessage[];
    extraInfo?: { label: string; value: string }[];
    linkedTasks?: DetailsLinkedTask[];
    recentFiles?: DetailsRecentFile[];
    formatPreview: (message: string) => string;
    onShowAddMember: () => void;
    onScrollToMessage?: (messageId: string) => void;
    onSearchMessages?: () => void;
    /** Mutes or unmutes the conversation for the current user (state comes from group.isMuted). */
    onToggleMute?: () => void;
    onOpenTask?: (taskId: number) => void;
    /** Saves the group's "About" text; resolves false when it failed (the error is shown by the page). */
    onSaveDescription?: (text: string) => Promise<boolean>;
    /** Removes the group for everyone; offered to its creator only. Resolves false when it failed. */
    onDeleteGroup?: () => Promise<boolean>;
  };

/** Identity, quick actions, counts, and a short look at the people, work, files and pins of a conversation. */
export function DetailsOverview({
  onShowMembers,
  onOpenShared,
  ...details
}: DetailsOverviewProps & {
  onShowMembers: () => void;
  /** Absent when the conversation's shared items cannot be opened from here. */
  onOpenShared?: (kind: SharedKind) => void;
}) {
  const { group, locale, canManage, groupUsers, onlineUsers, presenceHydrated } = details;
  const text = (key: string) => chatPanelText(locale, key);
  const isGroup = group.isGroup !== false;
  const onlineCount = presenceHydrated ? groupUsers.filter(member => onlineUsers.has(member.username)).length : null;
  const me = groupUsers.find(member => member.username === details.currentUsername);
  // Describing the group follows the renaming rule: only its creator.
  const isCreator = Boolean(me && isGroupCreator(group, me));
  const openWork = onOpenShared && (() => onOpenShared('work'));
  const openFiles = onOpenShared && (() => onOpenShared('files'));
  return (
    <>
      <DetailsHero
        group={group}
        locale={locale}
        memberCount={groupUsers.length}
        onlineCount={onlineCount}
        canManage={canManage}
        isEditingName={details.isEditingName}
        editedName={details.editedName}
        photoUploading={details.photoUploading}
        onStartEditName={details.onStartEditName}
        onEditedNameChange={details.onEditedNameChange}
        onSaveName={details.onSaveName}
        onCancelEditName={details.onCancelEditName}
        onUploadPhoto={details.onUploadPhoto}
        onRemovePhoto={details.onRemovePhoto}
      />
      <DetailsQuickActions
        locale={locale}
        onSearch={details.onSearchMessages}
        onShared={openWork}
        onAddMember={canManage && isGroup ? details.onShowAddMember : undefined}
      />
      <DetailsStats
        items={[
          { label: text('statMembers'), value: groupUsers.length, onClick: onShowMembers },
          { label: text('statOnline'), value: onlineCount ?? '—', tone: 'success' },
          { label: text('statWork'), value: details.workCount, onClick: openWork },
          { label: text('statFiles'), value: details.fileCount, onClick: openFiles },
        ]}
      />
      {details.extraInfo && details.extraInfo.length > 0 && (
        <dl className="chat-details-info">
          {details.extraInfo.map(item => (
            <div key={item.label}>
              <dt>{item.label}</dt>
              <dd title={item.value}>{item.value}</dd>
            </div>
          ))}
        </dl>
      )}
      <DetailsAbout group={group} locale={locale} canEdit={isCreator} onSave={details.onSaveDescription} />
      <DetailsSection
        title={text('membersPreview')}
        count={groupUsers.length}
        action={
          groupUsers.length > PREVIEW_MEMBERS ? (
            <button type="button" className="chat-section-link" onClick={onShowMembers}>
              {text('seeAllMembers')}
            </button>
          ) : undefined
        }
      >
        <MemberList
          members={sortMembersByPresence(groupUsers, details.presenceStatuses, presenceHydrated).slice(
            0,
            PREVIEW_MEMBERS,
          )}
          group={group}
          locale={locale}
          isDark={details.isDark}
          canManage={canManage}
          currentUsername={details.currentUsername}
          presenceStatuses={details.presenceStatuses}
          presenceHydrated={presenceHydrated}
          onStartDirectChat={details.onStartDirectChat}
          onRemoveMember={details.onRemoveMember}
        />
      </DetailsSection>
      <DetailsLinkedTasks
        tasks={details.linkedTasks ?? []}
        locale={locale}
        onOpen={details.onOpenTask}
        onSeeAll={openWork}
      />
      <DetailsRecentFiles files={details.recentFiles ?? []} locale={locale} onSeeAll={openFiles} />
      <DetailsSection title={text('pinnedTitle')} count={details.pinnedMessages.length || undefined}>
        <PinnedPreview
          messages={details.pinnedMessages.slice(0, PREVIEW_PINS)}
          locale={locale}
          formatPreview={details.formatPreview}
          onOpen={details.onScrollToMessage}
        />
      </DetailsSection>
      {details.onToggleMute && (
        <MuteToggle muted={Boolean(group.isMuted)} locale={locale} onToggle={details.onToggleMute} />
      )}
      {isCreator && isGroup && details.onDeleteGroup && (
        <DeleteGroupControl locale={locale} onDelete={details.onDeleteGroup} />
      )}
    </>
  );
}
