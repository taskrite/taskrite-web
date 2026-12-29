import { act, fireEvent, render, screen } from '@testing-library/react';
import { translate } from '@/i18n';
import type { ChatMessage } from '@/features/group-chat/types';
import { ChatThreadPanel } from '../ChatThreadPanel';

const root: ChatMessage = {
  id: '10',
  groupId: 7,
  username: 'elif',
  name: 'Elif',
  surname: 'Kaya',
  message: 'Board columns are ready',
  sentAt: '2026-12-05T16:42:00',
  isRead: true,
};
const reply: ChatMessage = {
  id: '11',
  groupId: 7,
  username: 'mert',
  name: 'Mert',
  surname: 'Tan',
  message: 'Scrollbar still shows',
  sentAt: '2026-12-05T16:58:00',
  isRead: true,
  replyToMessageId: 10,
};

function renderPanel(overrides: Partial<React.ComponentProps<typeof ChatThreadPanel>> = {}) {
  const props: React.ComponentProps<typeof ChatThreadPanel> = {
    root,
    replies: [reply],
    locale: 'en',
    isDark: false,
    sending: false,
    renderContent: message => message.message,
    onSend: jest.fn().mockResolvedValue(true),
    onJumpToMessage: jest.fn(),
    onClose: jest.fn(),
    ...overrides,
  };
  render(<ChatThreadPanel {...props} />);
  return props;
}

describe('ChatThreadPanel', () => {
  it('shows the root message above its replies', () => {
    renderPanel();
    expect(screen.getByText('Board columns are ready')).toBeInTheDocument();
    expect(screen.getByText('Scrollbar still shows')).toBeInTheDocument();
    expect(screen.getAllByText(translate('en', 'chatThread.oneReply')).length).toBeGreaterThan(0);
  });

  it('sends with Enter and clears the box', async () => {
    const props = renderPanel();
    const box = screen.getByRole('textbox', { name: translate('en', 'chatThread.placeholder') });
    fireEvent.change(box, { target: { value: '  Fixed it  ' } });
    await act(async () => {
      fireEvent.keyDown(box, { key: 'Enter' });
    });
    expect(props.onSend).toHaveBeenCalledWith('Fixed it', false);
    expect(box).toHaveValue('');
  });

  it('sends to the conversation too when asked', async () => {
    const props = renderPanel();
    fireEvent.click(screen.getByRole('checkbox', { name: translate('en', 'chatThread.alsoToChannel') }));
    const box = screen.getByRole('textbox', { name: translate('en', 'chatThread.placeholder') });
    fireEvent.change(box, { target: { value: 'Shipping it' } });
    await act(async () => {
      fireEvent.keyDown(box, { key: 'Enter' });
    });
    expect(props.onSend).toHaveBeenCalledWith('Shipping it', true);
  });

  it('keeps the draft when sending fails', async () => {
    renderPanel({ onSend: jest.fn().mockResolvedValue(false) });
    const box = screen.getByRole('textbox', { name: translate('en', 'chatThread.placeholder') });
    fireEvent.change(box, { target: { value: 'Fixed it' } });
    await act(async () => {
      fireEvent.keyDown(box, { key: 'Enter' });
    });
    expect(box).toHaveValue('Fixed it');
  });

  it('closes with Escape and says when the root is gone', () => {
    const props = renderPanel({ root: null, replies: [] });
    expect(screen.getByText(translate('en', 'chatThread.missing'))).toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole('complementary'), { key: 'Escape' });
    expect(props.onClose).toHaveBeenCalled();
  });
});
