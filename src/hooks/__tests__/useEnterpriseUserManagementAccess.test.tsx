import { act, renderHook, waitFor } from '@testing-library/react';
import { useEnterpriseUserManagementAccess } from '../useEnterpriseUserManagementAccess';
import { authFetch } from '@/lib/api/apiClient';
import { SESSION_SCOPE_RESET_EVENT } from '@/lib/auth/sessionScope';

let mockUserId = 5;
jest.mock('@/context/AuthContext', () => ({ useAuth: () => ({ user: { userId: mockUserId } }) }));
jest.mock('@/config/deployment', () => ({ isEnterpriseDeployment: true }));
jest.mock('@/lib/api/apiClient', () => ({ authFetch: jest.fn() }));
const fetchMock = authFetch as jest.Mock;
const response = (allowed: boolean) => ({ ok: true, json: async () => ({ canManageUsers: allowed }) });

beforeEach(() => {
  fetchMock.mockReset();
  mockUserId = 5;
});

test('explicit instance grant is refreshed on focus and revocation hides access', async () => {
  fetchMock.mockResolvedValueOnce(response(true)).mockResolvedValueOnce(response(false));
  const { result } = renderHook(() => useEnterpriseUserManagementAccess());
  await waitFor(() => expect(result.current.hasAccess).toBe(true));
  act(() => window.dispatchEvent(new Event('focus')));
  await waitFor(() => expect(result.current.loading).toBe(false));
  expect(result.current.hasAccess).toBe(false);
});

test('a late prior-user response cannot grant access after the user changes', async () => {
  let finish!: (value: any) => void;
  fetchMock
    .mockImplementationOnce(
      () =>
        new Promise(resolve => {
          finish = resolve;
        }),
    )
    .mockResolvedValueOnce(response(false));
  const { result, rerender } = renderHook(() => useEnterpriseUserManagementAccess());
  mockUserId = 6;
  rerender();
  await waitFor(() => expect(result.current.loading).toBe(false));
  await act(async () => finish(response(true)));
  expect(result.current.hasAccess).toBe(false);
});

test('session reset rechecks the grant and failures deny access', async () => {
  fetchMock.mockResolvedValueOnce(response(true)).mockRejectedValueOnce(new Error('offline'));
  const { result } = renderHook(() => useEnterpriseUserManagementAccess());
  await waitFor(() => expect(result.current.hasAccess).toBe(true));
  act(() => window.dispatchEvent(new Event(SESSION_SCOPE_RESET_EVENT)));
  await waitFor(() => expect(result.current.loading).toBe(false));
  expect(result.current.hasAccess).toBe(false);
});
