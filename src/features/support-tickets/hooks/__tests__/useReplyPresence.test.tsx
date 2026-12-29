import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useReplyPresence } from '../useReplyPresence';
import { WORKSPACE_AUTHORIZATION_CHANGED_EVENT } from '@/lib/auth/workspaceAuthorizationEvents';
const mockConnection = { invoke: jest.fn() };
jest.mock('@/context/ChatHubContext', () => ({
  useChatHub: () => ({ connection: mockConnection, isConnected: true }),
}));
function Probe({ ticket = 42, allowed = true }: { ticket?: number; allowed?: boolean }) {
  const presence = useReplyPresence(1, ticket, allowed);
  return (
    <>
      <output>{presence.other ? 'other' : 'none'}</output>
      <textarea aria-label="draft" onChange={presence.typing} onBlur={presence.stop} />
    </>
  );
}
beforeEach(() => {
  mockConnection.invoke.mockReset().mockResolvedValue(false);
  Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' });
});
test('opening a ticket only reads; input starts one coalesced connection-scoped heartbeat', async () => {
  render(<Probe />);
  await waitFor(() => expect(mockConnection.invoke).toHaveBeenCalledWith('SupportReplyPresence', 1, 42, null));
  expect(mockConnection.invoke.mock.calls.some(c => c[3] === true)).toBe(false);
  fireEvent.change(screen.getByLabelText('draft'), { target: { value: 'first' } });
  await waitFor(() => expect(mockConnection.invoke).toHaveBeenCalledWith('SupportReplyPresence', 1, 42, true));
  fireEvent.change(screen.getByLabelText('draft'), { target: { value: 'second' } });
  expect(mockConnection.invoke.mock.calls.filter(c => c[3] === true)).toHaveLength(1);
  fireEvent.blur(screen.getByLabelText('draft'));
  expect(mockConnection.invoke).toHaveBeenCalledWith('SupportReplyPresence', 1, 42, false);
});
test('revocation hides advisory immediately and ignores an older successful response', async () => {
  let release!: (v: boolean) => void;
  mockConnection.invoke.mockImplementation((...args) =>
    args[3] === false
      ? Promise.resolve(false)
      : new Promise(resolve => {
          release = resolve;
        }),
  );
  const view = render(<Probe />);
  act(() => window.dispatchEvent(new Event(WORKSPACE_AUTHORIZATION_CHANGED_EVENT)));
  await act(async () => release(true));
  expect(screen.getByText('none')).toBeInTheDocument();
  view.rerender(<Probe allowed={false} />);
  expect(screen.getByText('none')).toBeInTheDocument();
});
test('switch and unmount remove only this connection presence; no recipient identity or draft is sent', async () => {
  const view = render(<Probe />);
  await act(async () => undefined);
  view.rerender(<Probe ticket={43} />);
  await act(async () => undefined);
  expect(mockConnection.invoke).toHaveBeenCalledWith('SupportReplyPresence', 1, 42, false);
  view.unmount();
  expect(mockConnection.invoke).toHaveBeenCalledWith('SupportReplyPresence', 1, 43, false);
  expect(mockConnection.invoke.mock.calls.every(c => c.length === 4)).toBe(true);
});
