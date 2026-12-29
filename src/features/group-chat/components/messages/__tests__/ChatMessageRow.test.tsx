import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { translate } from '@/i18n';
import type { ChatMessage } from '@/features/group-chat/types';
import { ChatMessageRow, type ChatMessageRowActions } from '../ChatMessageRow';

const messages: ChatMessage[] = [
  {
    id: '101',
    groupId: 7,
    username: 'ayse',
    name: 'Ayse',
    surname: 'Demir',
    message: 'first message',
    sentAt: '2026-11-24T09:00:00',
    isRead: true,
  },
  {
    id: '102',
    groupId: 7,
    username: 'mehmet',
    name: 'Mehmet',
    surname: 'Kaya',
    message: 'second message',
    sentAt: '2026-11-24T09:05:00',
    isRead: true,
  },
];
const noReplies: ChatMessage[] = [];
const noDownloads: Record<number, 'idle' | 'loading' | 'error'> = {};
const replyLabel = () => translate('en', 'ui.groupChatPage.reply');

type HarnessProps = {
  /** Row body renders per message id: each row calls `actions.renderContent` exactly once per render. */
  renders: Map<string, number>;
  onReply: (message: ChatMessage, draft: string) => void;
};

// Mirrors GroupChatPage: composer text in page state, memoized rows, and one stable actions object
// that forwards to the handlers of the latest render.
function ChatHarness({ renders, onReply }: HarnessProps) {
  const [input, setInput] = React.useState('');
  const [highlightedId, setHighlightedId] = React.useState<string | null>(null);
  const handlersRef = React.useRef<ChatMessageRowActions | null>(null);
  const actions = React.useMemo<ChatMessageRowActions>(() => {
    const latest = () => handlersRef.current as ChatMessageRowActions;
    return {
      registerElement: (id, el) => latest().registerElement(id, el),
      openContextMenu: (event, id) => latest().openContextMenu(event, id),
      openContextMenuFromKeyboard: (event, id) => latest().openContextMenuFromKeyboard(event, id),
      openEmojiPicker: (id, anchor) => latest().openEmojiPicker(id, anchor),
      openActions: (id, anchor) => latest().openActions(id, anchor),
      startReply: message => latest().startReply(message),
      toggleReaction: (message, emoji) => latest().toggleReaction(message, emoji),
      scrollToMessage: id => latest().scrollToMessage(id),
      openThread: id => latest().openThread(id),
      createTask: message => latest().createTask(message),
      discard: message => latest().discard(message),
      retry: message => latest().retry(message),
      download: (fileId, fileName) => latest().download(fileId, fileName),
      openLightbox: (fileId, fileName) => latest().openLightbox(fileId, fileName),
      openTask: taskId => latest().openTask(taskId),
      openTicket: ticketId => latest().openTicket(ticketId),
      renderContent: message => latest().renderContent(message),
      renderReplyExcerpt: text => latest().renderReplyExcerpt(text),
    };
  }, []);
  const noop = () => undefined;
  handlersRef.current = {
    registerElement: noop,
    openContextMenu: noop,
    openContextMenuFromKeyboard: noop,
    openEmojiPicker: noop,
    openActions: noop,
    // Reads the latest composer text: a stale closure would still see the text of the row's first render.
    startReply: message => onReply(message, input),
    toggleReaction: noop,
    scrollToMessage: setHighlightedId,
    openThread: noop,
    createTask: noop,
    discard: noop,
    retry: noop,
    download: noop,
    openLightbox: noop,
    openTask: noop,
    openTicket: noop,
    renderContent: message => {
      renders.set(message.id, (renders.get(message.id) ?? 0) + 1);
      return message.message;
    },
    renderReplyExcerpt: text => text,
  };

  return (
    <div>
      {messages.map((message, index) => (
        <ChatMessageRow
          key={message.id}
          message={message}
          dayLabel={index === 0 ? 'Today' : null}
          isOwn={false}
          isCompactSequence={false}
          showTimestamp
          hasOpenOverlay={false}
          menuOpen={false}
          isHighlighted={highlightedId === message.id}
          threadReplies={noReplies}
          presence="online"
          fileDownloadState={noDownloads}
          retryDisabled={false}
          isDark={false}
          locale="en"
          allowTasks
          conversationIdentity="group:7"
          contentRevision={null}
          actions={actions}
        />
      ))}
      <button type="button" onClick={() => actions.scrollToMessage('102')}>
        jump to 102
      </button>
      <textarea aria-label="composer" value={input} onChange={event => setInput(event.target.value)} />
    </div>
  );
}

describe('ChatMessageRow', () => {
  it('does not re-render existing rows while the composer text changes', () => {
    const renders = new Map<string, number>();
    render(<ChatHarness renders={renders} onReply={jest.fn()} />);
    expect(renders.get('101')).toBe(1);
    expect(renders.get('102')).toBe(1);

    const composer = screen.getByLabelText('composer');
    for (const value of ['h', 'he', 'hel', 'hello']) fireEvent.change(composer, { target: { value } });

    expect(composer).toHaveValue('hello');
    expect(renders.get('101')).toBe(1);
    expect(renders.get('102')).toBe(1);
  });

  it('re-renders only the row whose props change (scroll-to-message highlight)', () => {
    const renders = new Map<string, number>();
    const { container } = render(<ChatHarness renders={renders} onReply={jest.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: 'jump to 102' }));

    expect(renders.get('101')).toBe(1);
    expect(renders.get('102')).toBe(2);
    expect(container.querySelector('[data-message-id="102"]')?.className).toContain('bg-blue-50');
    expect(container.querySelector('[data-message-id="101"]')?.className).not.toContain('bg-blue-50');
  });

  it('forwards row actions to the latest page handlers (no stale closures)', () => {
    const renders = new Map<string, number>();
    const onReply = jest.fn();
    render(<ChatHarness renders={renders} onReply={onReply} />);

    fireEvent.change(screen.getByLabelText('composer'), { target: { value: 'draft after first render' } });
    fireEvent.click(screen.getAllByRole('button', { name: replyLabel() })[1]);

    expect(renders.get('102')).toBe(1);
    expect(onReply).toHaveBeenCalledTimes(1);
    expect(onReply.mock.calls[0][0].id).toBe('102');
    expect(onReply.mock.calls[0][1]).toBe('draft after first render');
  });
});
