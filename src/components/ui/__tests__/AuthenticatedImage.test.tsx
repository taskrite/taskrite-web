import React from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import AuthenticatedImage from '../AuthenticatedImage';
import { authFetch } from '@/lib/api/apiClient';
import { beginPrivateImageValidation, invalidatePrivateImages } from '@/lib/images/privateImages';
import { API_BASE_URL } from '@/config/apiConfig';
import { SESSION_SCOPE_RESET_EVENT } from '@/lib/auth/sessionScope';
jest.mock('@/lib/api/apiClient', () => ({ authFetch: jest.fn() }));
const fetchMock = authFetch as jest.Mock;
const image = `${API_BASE_URL}/api/products/9/logo?revision=one`;
const response = () => ({ ok: true, blob: async () => new Blob(['test'], { type: 'image/png' }) });
beforeEach(() => {
  invalidatePrivateImages();
  fetchMock.mockReset();
  URL.createObjectURL = jest.fn(() => `blob:private-${Math.random()}`);
  URL.revokeObjectURL = jest.fn();
});
test('two live consumers share one Bearer transport and revoke the Blob after the last unmount', async () => {
  fetchMock.mockResolvedValue(response());
  const view = render(
    <>
      <AuthenticatedImage src={image} alt="first" />
      <AuthenticatedImage src={image} alt="second" />
    </>,
  );
  await waitFor(() => expect(screen.getByAltText('first').getAttribute('src')).toMatch(/^blob:/));
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(fetchMock).toHaveBeenCalledWith(
    image,
    expect.objectContaining({ cache: 'no-store', signal: expect.any(AbortSignal) }),
  );
  expect(screen.getByAltText('first').getAttribute('src')).toBe(screen.getByAltText('second').getAttribute('src'));
  view.rerender(<AuthenticatedImage src={image} alt="first" />);
  expect(URL.revokeObjectURL).not.toHaveBeenCalled();
  view.unmount();
  expect(URL.revokeObjectURL).toHaveBeenCalledTimes(1);
});
test('revalidation purges the old Blob immediately and requires a fresh authorized read', async () => {
  fetchMock.mockResolvedValueOnce(response());
  render(<AuthenticatedImage src={image} alt="logo" fallback={<span>fallback</span>} />);
  await screen.findByAltText('logo');
  fetchMock.mockResolvedValueOnce({ ok: false });
  act(() => invalidatePrivateImages());
  expect(screen.queryByAltText('logo')).not.toBeInTheDocument();
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
  expect(screen.getByText('fallback')).toBeInTheDocument();
  expect(URL.revokeObjectURL).toHaveBeenCalledTimes(1);
});
test('a late response after logout/scope reset creates no Object URL and reveals no old image', async () => {
  let resolve!: (value: any) => void;
  fetchMock
    .mockImplementationOnce(
      () =>
        new Promise(done => {
          resolve = done;
        }),
    )
    .mockResolvedValue({ ok: false });
  render(<AuthenticatedImage src={image} alt="logo" fallback={<span>closed</span>} />);
  act(() => window.dispatchEvent(new Event(SESSION_SCOPE_RESET_EVENT)));
  await act(async () => {
    resolve(response());
  });
  expect(URL.createObjectURL).not.toHaveBeenCalled();
  expect(screen.queryByAltText('logo')).not.toBeInTheDocument();
});
test('unmounted late requests cannot leak an Object URL', async () => {
  let resolve!: (value: any) => void;
  fetchMock.mockImplementation(
    () =>
      new Promise(done => {
        resolve = done;
      }),
  );
  const view = render(<AuthenticatedImage src={image} alt="logo" />);
  view.unmount();
  await act(async () => {
    resolve(response());
  });
  expect(URL.createObjectURL).not.toHaveBeenCalled();
});
test('revision changes abort and discard the previous image', async () => {
  fetchMock.mockResolvedValue(response());
  const view = render(<AuthenticatedImage src={image} alt="logo" />);
  await waitFor(() => expect(screen.getByAltText('logo').getAttribute('src')).toMatch(/^blob:/));
  const signal = fetchMock.mock.calls[0][1].signal as AbortSignal;
  view.rerender(<AuthenticatedImage src={image.replace('one', 'two')} alt="logo" />);
  expect(signal.aborted).toBe(true);
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
  expect(URL.revokeObjectURL).toHaveBeenCalledTimes(1);
});
test('static and external images never receive API authentication', () => {
  render(<AuthenticatedImage src="https://example.invalid/logo.png" alt="public" />);
  expect(fetchMock).not.toHaveBeenCalled();
  expect(screen.getByAltText('public')).toHaveAttribute('src', 'https://example.invalid/logo.png');
});
test('pending product validation waits for the latest logo revision without fetching the old reference', async () => {
  fetchMock.mockResolvedValue(response());
  let end!: () => void;
  act(() => {
    end = beginPrivateImageValidation();
  });
  const view = render(<AuthenticatedImage src={image} alt="logo" fallback={<span>waiting</span>} />);
  expect(fetchMock).not.toHaveBeenCalled();
  view.rerender(<AuthenticatedImage src={image.replace('one', 'two')} alt="logo" />);
  expect(fetchMock).not.toHaveBeenCalled();
  act(() => end());
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
  expect(fetchMock.mock.calls[0][0]).toContain('revision=two');
});
test('legacy avatars and CDN previews use the same private Blob lifecycle', async () => {
  fetchMock.mockResolvedValue(response());
  render(
    <>
      <AuthenticatedImage src={`${API_BASE_URL}/uploads/avatars/user-7-${'a'.repeat(32)}.png`} alt="avatar" />
      <AuthenticatedImage src={`${API_BASE_URL}/api/cdn/file/6`} alt="chat" />
    </>,
  );
  await waitFor(() => expect(screen.getByAltText('chat').getAttribute('src')).toMatch(/^blob:/));
  expect(fetchMock).toHaveBeenCalledTimes(2);
  expect(screen.getByAltText('avatar').getAttribute('src')).toMatch(/^blob:/);
});
