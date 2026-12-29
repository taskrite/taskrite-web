import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { getMessageActionToolbarPlacement, MessageActionToolbar, QUICK_REACTIONS } from '../MessageActionToolbar';
import type { ChatMessage } from '@/features/group-chat/types';

const message: ChatMessage = {
  id: '7',
  groupId: 1,
  username: 'me',
  message: 'selam',
  sentAt: '2026-11-29T10:00:00',
  isRead: false,
};

describe('MessageActionToolbar', () => {
  it('sits on the outer edge of the bubble', () => {
    expect(getMessageActionToolbarPlacement(true)).toBe('end');
    expect(getMessageActionToolbarPlacement(false)).toBe('start');
  });

  it('offers quick reactions before reply, emoji and more, each with an accessible name', () => {
    const onQuickReact = jest.fn();
    const onReply = jest.fn();
    render(
      <MessageActionToolbar
        message={message}
        isOwn
        isDark={false}
        locale="en"
        menuOpen={false}
        onReact={jest.fn()}
        onReply={onReply}
        onMore={jest.fn()}
        onQuickReact={onQuickReact}
      />,
    );
    const toolbar = screen.getByRole('group');
    expect(toolbar).toHaveAttribute('data-side', 'end');
    const names = screen.getAllByRole('button').map(button => button.getAttribute('aria-label'));
    expect(names).toEqual([
      ...QUICK_REACTIONS.map(emoji => `React with ${emoji}`),
      'Reply',
      expect.any(String),
      expect.any(String),
    ]);
    fireEvent.click(screen.getByRole('button', { name: 'React with 👍' }));
    expect(onQuickReact).toHaveBeenCalledWith(message, '👍');
    fireEvent.click(screen.getByRole('button', { name: 'Reply' }));
    expect(onReply).toHaveBeenCalledWith(message);
  });

  it('leaves quick reactions out when the message cannot be reacted to', () => {
    render(
      <MessageActionToolbar
        message={message}
        isOwn={false}
        isDark={false}
        locale="en"
        menuOpen={false}
        onReact={jest.fn()}
        onReply={jest.fn()}
        onMore={jest.fn()}
      />,
    );
    expect(screen.queryByRole('button', { name: /React with/ })).not.toBeInTheDocument();
    expect(screen.getAllByRole('button')).toHaveLength(3);
  });
});
