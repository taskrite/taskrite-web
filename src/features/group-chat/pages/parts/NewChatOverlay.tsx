import React from 'react';
import { useI18n } from '@/context/LanguageContext';
import { useTheme } from '@/context/ThemeContext';
import { NewChatDialog } from '../../components/conversations/NewChatDialog';
import type { NewChatDialogState } from '../../hooks/useNewChatDialog';
import type { ChatGroup, ChatUserSummary } from '../../types';
import type { PresenceStatus } from '../../utils/presence/presenceState';

type NewChatOverlayProps = {
  newChat: NewChatDialogState;
  people: ChatUserSummary[];
  groups: ChatGroup[];
  username: string;
  memberSearch: string;
  onMemberSearchChange: (search: string) => void;
  statusOf: (username?: string) => PresenceStatus;
  onOpenConversation: (group: ChatGroup) => void;
};

/** The open "new chat" dialog. */
export const NewChatOverlay: React.FC<NewChatOverlayProps> = ({
  newChat,
  people,
  groups,
  username,
  memberSearch,
  onMemberSearchChange,
  statusOf,
  onOpenConversation,
}) => {
  const { locale } = useI18n();
  const { theme } = useTheme();
  return (
    <NewChatDialog
      dialogRef={newChat.dialogRef}
      nameRef={newChat.nameRef}
      queryRef={newChat.queryRef}
      mode={newChat.mode}
      people={people}
      groups={groups}
      currentUsername={username}
      query={memberSearch}
      selectedIds={newChat.memberIds}
      channelName={newChat.name}
      invalid={newChat.invalid}
      error={newChat.error}
      pending={newChat.pending}
      locale={locale}
      isDark={theme === 'dark'}
      getPresence={statusOf}
      onModeChange={newChat.changeMode}
      onQueryChange={onMemberSearchChange}
      onSelectedChange={newChat.changeMembers}
      onChannelNameChange={newChat.changeName}
      onOpenConversation={group => {
        newChat.close();
        onOpenConversation(group);
      }}
      onSubmit={() => void newChat.submit()}
      onClose={newChat.close}
    />
  );
};
