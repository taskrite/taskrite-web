import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ChatUserSummary } from '../../types';
import { useComposerEditing } from '../useComposerEditing';
import { useMentionPicker } from '../useMentionPicker';

jest.mock('@/context/LanguageContext', () => ({ useI18n: () => ({ locale: 'en' }) }));

const members = [{ id: 2, username: 'deniz', name: 'Deniz', surname: 'Ada' }] as unknown as ChatUserSummary[];
const send = jest.fn();
const openPicker = jest.fn();

function Composer({ canShareTasks = true }: { canShareTasks?: boolean }) {
  const [text, setText] = React.useState('');
  const inputRef = React.useRef<HTMLTextAreaElement>(null);
  const editing = useComposerEditing({
    draft: { text, setText, inputRef },
    mentions: useMentionPicker(members),
    signalTyping: jest.fn(),
    canShareTasks,
    openPicker,
    send: () => send(text),
  });
  return <textarea ref={inputRef} value={text} onChange={editing.handleChange} onKeyDown={editing.handleKeyDown} />;
}

function typeAndPressEnter(text: string, init: { shiftKey?: boolean } = {}) {
  const input = screen.getByRole<HTMLTextAreaElement>('textbox');
  fireEvent.change(input, { target: { value: text, selectionStart: text.length } });
  fireEvent.keyDown(input, { key: 'Enter', ...init });
  return input;
}

beforeEach(() => jest.clearAllMocks());

test.each([
  ['/task', 'task'],
  ['/GÖREV', 'task'],
  [' /ticket ', 'ticket'],
  ['/kayıt', 'ticket'],
])('Enter after %p opens the %s picker instead of sending', (command, picker) => {
  render(<Composer />);
  const input = typeAndPressEnter(command);
  expect(openPicker).toHaveBeenCalledWith(picker);
  expect(input.value).toBe('');
  expect(send).not.toHaveBeenCalled();
});

test.each(['hello', 'constructor', '__proto__', '/task please'])('Enter sends the ordinary message %p', message => {
  render(<Composer />);
  const input = typeAndPressEnter(message);
  expect(send).toHaveBeenCalledWith(message);
  expect(openPicker).not.toHaveBeenCalled();
  expect(input.value).toBe(message);
});

test('someone who may not share tasks sends the task command as text, but can still share tickets', () => {
  render(<Composer canShareTasks={false} />);
  typeAndPressEnter('/task');
  expect(send).toHaveBeenCalledWith('/task');
  typeAndPressEnter('/ticket');
  expect(openPicker.mock.calls).toEqual([['ticket']]);
});

test('Shift+Enter neither sends nor opens a picker', () => {
  render(<Composer />);
  typeAndPressEnter('/task', { shiftKey: true });
  expect(send).not.toHaveBeenCalled();
  expect(openPicker).not.toHaveBeenCalled();
});

test('Enter picks the highlighted person while mention suggestions are open', () => {
  render(<Composer />);
  const input = typeAndPressEnter('hi @den');
  expect(input.value).toBe('hi @deniz ');
  expect(send).not.toHaveBeenCalled();
});
