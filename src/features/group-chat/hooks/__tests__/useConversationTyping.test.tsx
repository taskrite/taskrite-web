import React from 'react';
import { act, render, screen } from '@testing-library/react';
import type { HubConnection } from '@microsoft/signalr';
import { useConversationTyping } from '../useConversationTyping';

const handlers = new Set<(event: any) => void>();
const connection = {
  on: (_event: string, handler: (event: any) => void) => handlers.add(handler),
  off: (_event: string, handler: (event: any) => void) => handlers.delete(handler),
} as unknown as HubConnection;

function Preview({ selected = 1, product = 10, connected = true }) {
  const groups = useConversationTyping(connection, connected, 'me', product);
  return (
    <>
      <output data-testid="first">{Array.from(groups.get(1) ?? []).join(',')}</output>
      <output data-testid="second">{Array.from(groups.get(2) ?? []).join(',')}</output>
      <output data-testid="active">{Array.from(groups.get(selected) ?? []).join(',')}</output>
    </>
  );
}
function emit(groupId: number | undefined, username = 'alice', isTyping = true) {
  act(() => handlers.forEach(handler => handler({ groupId, username, isTyping })));
}

beforeEach(() => {
  jest.useFakeTimers();
  handlers.clear();
});
afterEach(() => {
  jest.useRealTimers();
});

test('typing is shown only in the matching conversation and active header', () => {
  const view = render(<Preview />);
  emit(2);
  expect(screen.getByTestId('first')).toBeEmptyDOMElement();
  expect(screen.getByTestId('second')).toHaveTextContent('alice');
  expect(screen.getByTestId('active')).toBeEmptyDOMElement();
  view.rerender(<Preview selected={2} />);
  expect(screen.getByTestId('active')).toHaveTextContent('alice');
});

test('stop events and expiry are independent for the same user in different groups', () => {
  render(<Preview />);
  emit(1);
  act(() => {
    jest.advanceTimersByTime(2000);
  });
  emit(2);
  emit(2, 'bob');
  emit(2, 'bob', false);
  act(() => {
    jest.advanceTimersByTime(3000);
  });
  expect(screen.getByTestId('first')).toBeEmptyDOMElement();
  expect(screen.getByTestId('second')).toHaveTextContent('alice');
  emit(1);
  emit(2, 'alice', false);
  expect(screen.getByTestId('first')).toHaveTextContent('alice');
  expect(screen.getByTestId('second')).toBeEmptyDOMElement();
});

test('events without a group id and the current user are ignored', () => {
  render(<Preview />);
  emit(undefined);
  emit(0);
  emit(1, 'me');
  expect(screen.getByTestId('first')).toBeEmptyDOMElement();
  expect(screen.getByTestId('second')).toBeEmptyDOMElement();
});

test('switching products or disconnecting clears typing and cleanup preserves other listeners', () => {
  const external = jest.fn();
  handlers.add(external);
  const view = render(<Preview />);
  emit(1);
  view.rerender(<Preview product={20} />);
  expect(screen.getByTestId('first')).toBeEmptyDOMElement();
  emit(2);
  view.rerender(<Preview product={20} connected={false} />);
  expect(screen.getByTestId('second')).toBeEmptyDOMElement();
  expect(jest.getTimerCount()).toBe(0);
  view.unmount();
  expect(handlers.size).toBe(1);
  expect(handlers.has(external)).toBe(true);
});
