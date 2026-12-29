import React from 'react';
import API_URLS from '@/config/apiConfig';
import { useAppDialog } from '@/context/AppDialogContext';
import { useI18n } from '@/context/LanguageContext';
import { useNotification } from '@/context/NotificationContext';
import { translate } from '@/i18n';
import { authFetch, authPost } from '@/lib/api/apiClient';
import { ensureApiSuccess, getApiErrorMessage, logApiFailure } from '@/lib/api/apiErrors';
import type { ChatGroup, ChatUserSummary } from '../types';
import { toChatUser } from './logic/chatPayloads';
import { readMembers } from './logic/chatRequests';

type LoadedMembers = { groupId: number | null; users: ChatUserSummary[] };
const NONE_LOADED: LoadedMembers = { groupId: null, users: [] };

/** Members of the selected conversation: the list's own copy until the full member list has loaded. */
export function useConversationMembers(selectedGroup: ChatGroup | null, currentUserId: number) {
  const [loaded, setLoaded] = React.useState<LoadedMembers>(NONE_LOADED);
  const [isAdmin, setIsAdmin] = React.useState(false);
  const selectedGroupId = selectedGroup?.id ?? null;

  const members = React.useMemo(() => {
    if (selectedGroupId && loaded.groupId === selectedGroupId) return loaded.users;
    return Array.isArray(selectedGroup?.users) ? selectedGroup.users.map(toChatUser) : [];
  }, [loaded, selectedGroup?.users, selectedGroupId]);

  const canManage = Boolean(
    selectedGroup?.isGroup &&
    (isAdmin || (selectedGroup.createdBy && currentUserId && Number(selectedGroup.createdBy) === currentUserId)),
  );

  const reset = React.useCallback(() => {
    setLoaded(NONE_LOADED);
    setIsAdmin(false);
  }, []);

  return { members, loaded, setLoaded, isAdmin, setIsAdmin, canManage, reset };
}

export type ConversationMembers = ReturnType<typeof useConversationMembers>;

type MemberLoaderOptions = {
  selectedGroup: ChatGroup | null;
  username: string;
  listVersion: number;
  isConnected: boolean;
  membership: Pick<ConversationMembers, 'setLoaded' | 'setIsAdmin'>;
  activeConversationIdRef: React.RefObject<number | null>;
};

/** Loads the member list of the selected conversation, and again after a reconnect or a changed list. */
export function useMemberLoader({
  selectedGroup,
  username,
  listVersion,
  isConnected,
  membership: { setLoaded, setIsAdmin },
  activeConversationIdRef,
}: MemberLoaderOptions) {
  const groupId = selectedGroup?.id ?? null;
  const createdBy = selectedGroup?.createdBy ?? null;
  React.useEffect(() => {
    if (!groupId) return;
    let cancelled = false;
    authFetch(API_URLS.chatGroupMembers(groupId))
      .then(response => (response.ok ? readMembers(response) : []))
      .then(users => {
        if (cancelled || activeConversationIdRef.current !== groupId) return;
        setLoaded({ groupId, users });
        const currentUser = users.find(member => member.username === username);
        setIsAdmin(Boolean(createdBy && currentUser && createdBy === currentUser.userId));
      })
      .catch(error => {
        if (!cancelled) logApiFailure('Error refreshing group members:', error);
      });
    return () => {
      cancelled = true;
    };
  }, [activeConversationIdRef, createdBy, groupId, isConnected, listVersion, setIsAdmin, setLoaded, username]);
}

type MemberActionsOptions = {
  selectedGroup: ChatGroup | null;
  currentUserId: number;
  /** Changing workspace or conversation withdraws an open confirmation. */
  dialogScope: () => string;
  membership: Pick<ConversationMembers, 'canManage' | 'setLoaded'>;
};

/** Adding people to and removing them from the selected group. */
export function useMemberActions({ selectedGroup, currentUserId, dialogScope, membership }: MemberActionsOptions) {
  const appDialog = useAppDialog(dialogScope);
  const { addNotification } = useNotification();
  const { locale } = useI18n();
  const { canManage, setLoaded } = membership;

  /** Follows a saved change, so a failure here must not read as if the change itself had failed. */
  const reload = async (groupId: number) => {
    try {
      const response = await authFetch(API_URLS.chatGroupMembers(groupId));
      await ensureApiSuccess(response, 'message.send');
      setLoaded({ users: await readMembers(response), groupId });
    } catch (error) {
      logApiFailure('Error refreshing group members:', error);
    }
  };

  const reportFailure = (operation: string, error: unknown) => {
    logApiFailure(operation, error);
    addNotification(getApiErrorMessage(error, { locale, operation: 'message.send' }), 'error');
  };

  /** Resolves true when the person was added. */
  const addMember = async (userId: number): Promise<boolean> => {
    if (!selectedGroup) return false;
    try {
      const response = await authPost(API_URLS.chatAddMember, { groupId: selectedGroup.id, userId });
      await ensureApiSuccess(response, 'message.send');
      await reload(selectedGroup.id);
      return true;
    } catch (error) {
      reportFailure('Error adding member:', error);
      return false;
    }
  };

  const removeMember = (userId: number) =>
    appDialog.guard(async () => {
      if (!selectedGroup || !canManage) return;
      if (currentUserId && Number(userId) === currentUserId) {
        addNotification(translate(locale, 'ui.groupChatPage.cannotRemoveYourselfHere'), 'warning');
        return;
      }
      if (selectedGroup.createdBy && Number(userId) === Number(selectedGroup.createdBy)) {
        addNotification(translate(locale, 'ui.groupChatPage.groupOwnerCannotRemoved'), 'warning');
        return;
      }
      const confirmed = await appDialog.confirm({
        description: translate(locale, 'ui.groupChatPage.removeMemberGroup'),
        variant: 'danger',
      });
      if (!confirmed) return;
      try {
        const response = await authPost(API_URLS.chatRemoveMember, { groupId: selectedGroup.id, userId });
        await ensureApiSuccess(response, 'message.send');
        setLoaded(current =>
          current.groupId === selectedGroup.id
            ? { ...current, users: current.users.filter(member => Number(member.userId) !== Number(userId)) }
            : current,
        );
        await reload(selectedGroup.id);
      } catch (error) {
        reportFailure('Error removing member:', error);
      }
    }, undefined);

  return { addMember, removeMember };
}
