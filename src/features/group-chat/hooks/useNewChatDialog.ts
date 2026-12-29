import { useEffect, useRef, useState } from 'react';
import API_URLS from '@/config/apiConfig';
import { useI18n } from '@/context/LanguageContext';
import { useDialogFocus } from '@/hooks/useDialogFocus';
import { authPost } from '@/lib/api/apiClient';
import { ensureApiSuccess, getApiErrorMessage } from '@/lib/api/apiErrors';
import { getSessionScopeVersion } from '@/lib/auth/sessionScope';
import { findConversationWith, type NewChatMode } from '../components/conversations/NewChatDialog';
import type { ChatUserSummary } from '../types';
import { fetchConversations } from './logic/chatRequests';
import { groupNameFromPeople } from './logic/conversationNaming';
import type { ConversationStore } from './useConversationStore';

type NewChatDialogOptions = {
  productId: number | undefined;
  pinsStorageKey: string | null;
  username: string;
  authorized: boolean;
  people: ChatUserSummary[];
  /** The people search is shared with the details panel and the add-member dialog. */
  setMemberSearch: (search: string) => void;
  store: Pick<ConversationStore, 'groups' | 'setGroups' | 'selectConversation'>;
  startDirectChat: (person: ChatUserSummary) => Promise<void>;
};

/** The "new chat" dialog: a direct message to one or more people, or a named channel. */
export function useNewChatDialog({
  productId,
  pinsStorageKey,
  username,
  authorized,
  people,
  setMemberSearch,
  store: { groups, setGroups, selectConversation },
  startDirectChat,
}: NewChatDialogOptions) {
  const { locale } = useI18n();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<NewChatMode>('direct');
  const [name, setName] = useState('');
  const [memberIds, setMemberIds] = useState<number[]>([]);
  const [invalid, setInvalid] = useState<'name' | 'members' | null>(null);
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  /** Blocks a second submit in the same tick, and closing the dialog while the group is created. */
  const creatingRef = useRef(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const queryRef = useRef<HTMLInputElement>(null);

  const close = () => setOpen(false);
  useDialogFocus(open, dialogRef, () => {
    if (!creatingRef.current) close();
  });

  useEffect(() => {
    if (open) (mode === 'channel' ? nameRef : queryRef).current?.focus();
    else {
      setInvalid(null);
      setError('');
      setName('');
      setMemberIds([]);
      setMemberSearch('');
    }
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps -- focus once when the dialog opens

  useEffect(() => {
    setOpen(false);
    setName('');
    setMemberIds([]);
    setMemberSearch('');
  }, [productId, setMemberSearch]);

  const show = (nextMode: NewChatMode) => {
    setMode(nextMode);
    setOpen(true);
  };
  const changeMode = (nextMode: NewChatMode) => {
    setMode(nextMode);
    setInvalid(null);
    setError('');
  };
  const changeName = (nextName: string) => {
    setName(nextName);
    if (invalid === 'name') setInvalid(null);
  };
  const changeMembers = (ids: number[]) => {
    setMemberIds(ids);
    if (invalid === 'members') setInvalid(null);
  };

  const createGroup = async (requestedName: string) => {
    if (!productId || creatingRef.current || !authorized) return;
    const groupName = requestedName.trim();
    let missing: typeof invalid = null;
    if (!groupName) missing = 'name';
    else if (memberIds.length === 0) missing = 'members';
    setInvalid(missing);
    setError('');
    if (missing) {
      (missing === 'name' ? nameRef : queryRef).current?.focus();
      return;
    }

    const session = getSessionScopeVersion();
    creatingRef.current = true;
    setPending(true);
    try {
      const response = await authPost(API_URLS.chatCreateGroup, { name: groupName, productId, userIds: memberIds });
      await ensureApiSuccess(response, 'message.send');
      const { id } = await response.json();
      if (session !== getSessionScopeVersion() || !id) return;
      const conversations = await fetchConversations(productId, pinsStorageKey);
      if (session !== getSessionScopeVersion()) return;
      setGroups(conversations);
      close();
      const created = conversations.find(group => group.id === id);
      if (created) selectConversation(created, { replace: true });
    } catch (failure) {
      if (session === getSessionScopeVersion())
        setError(getApiErrorMessage(failure, { locale, operation: 'message.send' }));
    } finally {
      creatingRef.current = false;
      setPending(false);
    }
  };

  // Direct tab: one person opens (or starts) the direct conversation; more people start a group named after them.
  const submit = async () => {
    if (mode === 'channel') return createGroup(name);
    const chosen = memberIds
      .map(id => people.find(person => person.id === id))
      .filter((person): person is ChatUserSummary => !!person);
    if (!chosen.length) {
      setInvalid('members');
      queryRef.current?.focus();
      return;
    }
    const existing = findConversationWith(groups, username, chosen);
    if (existing) {
      close();
      selectConversation(existing);
      return;
    }
    if (chosen.length === 1) {
      close();
      await startDirectChat(chosen[0]);
      return;
    }
    return createGroup(groupNameFromPeople(chosen));
  };

  return {
    open,
    mode,
    name,
    memberIds,
    invalid,
    error,
    pending,
    dialogRef,
    nameRef,
    queryRef,
    show,
    close,
    changeMode,
    changeName,
    changeMembers,
    submit,
  };
}

export type NewChatDialogState = ReturnType<typeof useNewChatDialog>;
