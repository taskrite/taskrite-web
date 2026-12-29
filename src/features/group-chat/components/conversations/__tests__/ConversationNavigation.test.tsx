import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { translate } from '@/i18n';
import type { ChatGroup, ChatUserSummary } from '@/features/group-chat/types';
import { ChatEmptyState } from '../ChatEmptyState';
import { ChatConversationRail } from '../ChatConversationRail';
import { findConversationWith, NewChatDialog } from '../NewChatDialog';
import { ConversationListItem } from '../ConversationListItem';
import { DeleteGroupControl } from '../../details/overview/DeleteGroupControl';

jest.mock('@/components/ui/UserAvatar', () => ({ __esModule: true, default: () => null }));
jest.mock('../../media/AuthenticatedImage', () => ({ AuthenticatedImage: () => null }));

const people: ChatUserSummary[] = [
  { id: 2, username: 'mert', name: 'Mert', surname: 'Tan' },
  { id: 3, username: 'elif', name: 'Elif', surname: 'Kaya' },
];
const direct: ChatGroup = {
  id: 5,
  name: 'dm',
  isGroup: false,
  users: [{ username: 'me' }, { username: 'mert' }],
} as ChatGroup;
const trio: ChatGroup = {
  id: 6,
  name: 'trio',
  isGroup: true,
  users: [{ username: 'me' }, { username: 'mert' }, { username: 'elif' }],
} as ChatGroup;

describe('findConversationWith', () => {
  it('finds the direct conversation with one person', () => {
    expect(findConversationWith([trio, direct], 'me', [{ username: 'mert' }])).toBe(direct);
  });
  it('finds a group with exactly these people', () => {
    expect(findConversationWith([direct, trio], 'me', [{ username: 'elif' }, { username: 'mert' }])).toBe(trio);
  });
  it('finds nothing for nobody or for a different set', () => {
    expect(findConversationWith([direct], 'me', [])).toBeNull();
    expect(findConversationWith([direct], 'me', [{ username: 'elif' }])).toBeNull();
  });
});

describe('NewChatDialog', () => {
  function Harness(props: { onSubmit?: () => void; onOpen?: (group: ChatGroup) => void }) {
    const [query, setQuery] = React.useState('');
    const [selected, setSelected] = React.useState<number[]>([]);
    return (
      <NewChatDialog
        dialogRef={React.createRef()}
        nameRef={React.createRef()}
        queryRef={React.createRef()}
        mode="direct"
        people={people}
        groups={[direct]}
        currentUsername="me"
        query={query}
        selectedIds={selected}
        channelName=""
        invalid={null}
        error=""
        pending={false}
        locale="en"
        isDark={false}
        getPresence={() => 'offline'}
        onModeChange={jest.fn()}
        onQueryChange={setQuery}
        onSelectedChange={setSelected}
        onChannelNameChange={jest.fn()}
        onOpenConversation={props.onOpen ?? jest.fn()}
        onSubmit={props.onSubmit ?? jest.fn()}
        onClose={jest.fn()}
      />
    );
  }

  it('picks people from the keyboard and offers the existing conversation', () => {
    const onOpen = jest.fn();
    render(<Harness onOpen={onOpen} />);
    const to = screen.getByRole('combobox');
    fireEvent.change(to, { target: { value: 'mer' } });
    fireEvent.keyDown(to, { key: 'Enter' });
    expect(
      screen.getByRole('button', { name: translate('en', 'chatNewChat.remove', { name: 'Mert Tan' }) }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getAllByText(translate('en', 'chatNewChat.open'))[0].closest('button')!);
    expect(onOpen).toHaveBeenCalledWith(direct);
  });

  it('removes the last person with Backspace and submits with Enter', () => {
    const onSubmit = jest.fn();
    render(<Harness onSubmit={onSubmit} />);
    const to = screen.getByRole('combobox');
    fireEvent.change(to, { target: { value: 'eli' } });
    fireEvent.keyDown(to, { key: 'Enter' });
    fireEvent.keyDown(to, { key: 'Enter' });
    expect(onSubmit).toHaveBeenCalled();
    fireEvent.keyDown(to, { key: 'Backspace' });
    expect(
      screen.queryByRole('button', { name: translate('en', 'chatNewChat.remove', { name: 'Elif Kaya' }) }),
    ).not.toBeInTheDocument();
  });
});

describe('ChatEmptyState', () => {
  it('offers the three ways to start, invite only when allowed', () => {
    const onNewMessage = jest.fn();
    const { rerender } = render(
      <ChatEmptyState locale="en" onNewMessage={onNewMessage} onNewChannel={jest.fn()} onInviteTeam={jest.fn()} />,
    );
    expect(screen.getAllByRole('button')).toHaveLength(3);
    fireEvent.click(screen.getByRole('button', { name: new RegExp(translate('en', 'chatEmpty.messageTitle')) }));
    expect(onNewMessage).toHaveBeenCalled();
    rerender(<ChatEmptyState locale="en" onNewMessage={onNewMessage} onNewChannel={jest.fn()} />);
    expect(screen.getAllByRole('button')).toHaveLength(2);
  });
});

describe('ChatConversationRail', () => {
  it('lists conversations as icons with unread counts in their names', () => {
    const onSelect = jest.fn();
    const onExpand = jest.fn();
    render(
      <ChatConversationRail
        locale="en"
        isDark={false}
        selectedId={6}
        onExpand={onExpand}
        onSelect={onSelect}
        conversations={[
          { group: trio, label: '# trio', unread: 0 },
          { group: direct, label: 'Mert Tan', person: { username: 'mert' }, unread: 2 },
        ]}
      />,
    );
    expect(screen.getByRole('button', { name: '# trio' })).toHaveAttribute('aria-current', 'true');
    fireEvent.click(
      screen.getByRole('button', {
        name: translate('en', 'chatNavigation.railUnread', { name: 'Mert Tan', count: 2 }),
      }),
    );
    expect(onSelect).toHaveBeenCalledWith(direct);
    fireEvent.click(screen.getByRole('button', { name: translate('en', 'chatNavigation.railExpand') }));
    expect(onExpand).toHaveBeenCalled();
  });
});

describe('ConversationListItem row menu', () => {
  it('pins, mutes and marks as read from the ⋯ menu', () => {
    const onTogglePin = jest.fn();
    const onToggleMute = jest.fn();
    const onMarkRead = jest.fn();
    render(
      <ul>
        <ConversationListItem
          group={trio}
          allUsers={people}
          previewUsers={trio.users ?? []}
          unreadCount={3}
          isSelected={false}
          isDark={false}
          isPinBusy={false}
          locale="en"
          username="me"
          presenceStatuses={new Map()}
          presenceHydrated
          typingUsers={new Set()}
          buildDisplayName={(name, surname, fallback) => [name, surname].filter(Boolean).join(' ') || fallback || ''}
          formatLastMessagePreview={text => text}
          formatTimestamp={() => ''}
          onSelect={jest.fn()}
          onTogglePin={onTogglePin}
          onToggleMute={onToggleMute}
          onMarkRead={onMarkRead}
        />
      </ul>,
    );
    const open = () =>
      fireEvent.click(screen.getByRole('button', { name: translate('en', 'ui.conversationListItem.rowMenu') }));
    open();
    const menu = screen.getByRole('menu');
    fireEvent.click(within(menu).getByRole('menuitem', { name: translate('en', 'ui.conversationListItem.pin') }));
    expect(onTogglePin).toHaveBeenCalledWith(trio);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    open();
    fireEvent.click(screen.getByRole('menuitem', { name: translate('en', 'chatNavigation.mute') }));
    expect(onToggleMute).toHaveBeenCalledWith(trio);
    open();
    fireEvent.click(screen.getByRole('menuitem', { name: translate('en', 'ui.conversationListItem.markRead') }));
    expect(onMarkRead).toHaveBeenCalledWith(trio);
  });
  it('shows a pin marker on pinned conversations only', () => {
    const row = (group: ChatGroup) => (
      <ul>
        <ConversationListItem
          group={group}
          allUsers={people}
          previewUsers={group.users ?? []}
          unreadCount={0}
          isSelected={false}
          isDark={false}
          isPinBusy={false}
          locale="en"
          username="me"
          presenceStatuses={new Map()}
          presenceHydrated
          typingUsers={new Set()}
          buildDisplayName={(name, surname, fallback) => [name, surname].filter(Boolean).join(' ') || fallback || ''}
          formatLastMessagePreview={text => text}
          formatTimestamp={() => ''}
          onSelect={jest.fn()}
          onTogglePin={jest.fn()}
        />
      </ul>
    );
    const pinned = translate('en', 'ui.conversationListItem.pinned');
    const { rerender } = render(row(trio));
    expect(screen.queryByText(pinned)).not.toBeInTheDocument();
    rerender(row({ ...trio, isPinned: true }));
    expect(screen.getByText(pinned)).toBeInTheDocument();
  });
});

describe('DeleteGroupControl', () => {
  const t = (key: string) => translate('en', `chatPanels.${key}`);

  it('asks for confirmation before deleting and can be cancelled', async () => {
    const onDelete = jest.fn().mockResolvedValue(true);
    render(<DeleteGroupControl locale="en" onDelete={onDelete} />);
    fireEvent.click(screen.getByRole('button', { name: t('deleteGroup') }));
    expect(screen.getByRole('alertdialog')).toHaveTextContent(t('deleteGroupConfirm'));
    expect(screen.getByRole('button', { name: t('deleteGroupConfirmAction') })).toHaveFocus();
    fireEvent.click(screen.getByRole('button', { name: t('deleteGroupCancel') }));
    expect(onDelete).not.toHaveBeenCalled();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: t('deleteGroup') }));
    fireEvent.click(screen.getByRole('button', { name: t('deleteGroupConfirmAction') }));
    expect(onDelete).toHaveBeenCalledTimes(1);
    await screen.findByRole('button', { name: t('deleteGroupConfirmAction') });
  });
});
