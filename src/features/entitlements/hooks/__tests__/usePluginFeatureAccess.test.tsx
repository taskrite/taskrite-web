import React from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import { usePluginFeatureAccess } from '../usePluginFeatureAccess';
import { loadPluginAccessSnapshot, PLUGIN_ACCESS_CHANGED_EVENT } from '../../api/pluginAccessCache';

let mockScope = 0;
let mockAuthStatus = 'authenticated';
jest.mock('@/context/AuthContext', () => ({ useAuth: () => ({ authStatus: mockAuthStatus, user: { userId: 7 } }) }));
jest.mock('@/lib/auth/sessionScope', () => ({
  getSessionScopeVersion: () => mockScope,
  SESSION_SCOPE_RESET_EVENT: 'test:scope-reset',
}));
jest.mock('../../api/pluginAccessCache', () => ({
  getCachedPluginAccessSnapshot: () => null,
  loadPluginAccessSnapshot: jest.fn(),
  PLUGIN_ACCESS_CHANGED_EVENT: 'test:permissions-changed',
}));

const snapshot = (enabled: boolean) => ({
  accessItems: [{ featureKey: 'Customer_Ticket', isEnabled: enabled }],
  installItems: [],
  fetchedAt: Date.now(),
});
function Probe() {
  const { loading, hasAccess } = usePluginFeatureAccess('Customer_Ticket');
  return <output>{`${loading}:${hasAccess}`}</output>;
}
beforeEach(() => {
  mockScope = 0;
  mockAuthStatus = 'authenticated';
  jest.clearAllMocks();
});

test('a parent layout scope reset before passive subscriptions still settles denied', async () => {
  (loadPluginAccessSnapshot as jest.Mock).mockResolvedValue(snapshot(false));
  function ProductScope() {
    React.useLayoutEffect(() => {
      mockScope++;
      window.dispatchEvent(new Event('test:scope-reset'));
    }, []);
    return <Probe />;
  }
  render(<ProductScope />);
  await screen.findByText('false:false');
  expect(screen.queryByText('true:false')).not.toBeInTheDocument();
});

test('a mounted permission consumer drops the old account grant and reloads after scope change', async () => {
  let finish!: (value: ReturnType<typeof snapshot>) => void;
  (loadPluginAccessSnapshot as jest.Mock).mockResolvedValueOnce(snapshot(true)).mockImplementationOnce(
    () =>
      new Promise(resolve => {
        finish = resolve;
      }),
  );
  render(<Probe />);
  await screen.findByText('false:true');
  act(() => {
    mockScope++;
    window.dispatchEvent(new Event('test:scope-reset'));
  });
  expect(screen.getByText('true:false')).toBeInTheDocument();
  await act(async () => {
    finish(snapshot(false));
  });
  expect(screen.getByText('false:false')).toBeInTheDocument();
  expect(loadPluginAccessSnapshot).toHaveBeenCalledTimes(2);
});

test('logout removes a mounted grant and does not fetch permissions for an unauthenticated session', async () => {
  (loadPluginAccessSnapshot as jest.Mock).mockResolvedValue(snapshot(true));
  const { rerender } = render(<Probe />);
  await screen.findByText('false:true');
  mockAuthStatus = 'unauthenticated';
  rerender(<Probe />);
  act(() => {
    mockScope++;
    window.dispatchEvent(new Event('test:scope-reset'));
  });
  expect(screen.getByText('false:false')).toBeInTheDocument();
  expect(loadPluginAccessSnapshot).toHaveBeenCalledTimes(1);
});

test('an older permission load cannot overwrite a newer revocation result', async () => {
  let old!: (value: ReturnType<typeof snapshot>) => void;
  (loadPluginAccessSnapshot as jest.Mock)
    .mockImplementationOnce(
      () =>
        new Promise(resolve => {
          old = resolve;
        }),
    )
    .mockResolvedValueOnce(snapshot(false));
  render(<Probe />);
  act(() => {
    window.dispatchEvent(new Event(PLUGIN_ACCESS_CHANGED_EVENT));
  });
  await screen.findByText('false:false');
  await act(async () => {
    old(snapshot(true));
  });
  await waitFor(() => expect(screen.getByText('false:false')).toBeInTheDocument());
});

test.each([401, 403, 404, 500, 'AbortError'])('a rejected permission load settles denied: %s', async status => {
  (loadPluginAccessSnapshot as jest.Mock).mockRejectedValue(
    Object.assign(new Error(String(status)), { name: status === 'AbortError' ? status : 'Error' }),
  );
  render(<Probe />);
  await screen.findByText('false:false');
});
