import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import Login from '../Login';
import { LanguageProvider } from '@/context/LanguageContext';
import { authErrorMessage } from '../../utils/authErrorMessage';

const mockLoginWithSession = jest.fn();
jest.mock('react-router-dom', () => ({
  Link: ({ children, to, ...props }: any) => (
    <a href={to} {...props}>
      {children}
    </a>
  ),
  useNavigate: () => jest.fn(),
  useLocation: () => ({ pathname: '/login', state: null }),
}));
jest.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ authStatus: 'unauthenticated', user: null, loginWithSession: mockLoginWithSession }),
}));
jest.mock('@/config/deployment', () => ({ isSaaSDeployment: true }));
const originalFetch = global.fetch;
afterEach(() => {
  global.fetch = originalFetch;
});

function loginForm() {
  const view = render(
    <LanguageProvider initialLocale="en">
      <Login />
    </LanguageProvider>,
  );
  fireEvent.change(screen.getByLabelText('Username'), { target: { value: 'synthetic' } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'SyntheticOnly123!' } });
  return view.container.querySelector('form')!;
}

test('mail unavailability keeps the password flow retryable and never authenticates', async () => {
  global.fetch = jest.fn().mockResolvedValue({
    ok: false,
    status: 503,
    json: async () => ({ message: 'Verification email is temporarily unavailable. Please try again later.' }),
  });
  fireEvent.submit(loginForm());
  expect(await screen.findByRole('alert')).toHaveTextContent('Verification email is temporarily unavailable');
  expect(document.querySelector('input[autocomplete="one-time-code"]')).toBeNull();
  expect(screen.getByLabelText('Password')).toBeInTheDocument();
  expect(mockLoginWithSession).not.toHaveBeenCalled();
  expect(global.fetch).toHaveBeenCalledTimes(1);
});

test('retry after delivery failure still requires OTP verification before a session', async () => {
  global.fetch = jest
    .fn()
    .mockResolvedValueOnce({
      ok: false,
      status: 503,
      json: async () => ({ message: 'Verification email is temporarily unavailable. Please try again later.' }),
    })
    .mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({ tempToken: 'synthetic-challenge', message: 'Dispatch accepted' }),
    });
  const form = loginForm();
  fireEvent.submit(form);
  await screen.findByRole('alert');
  fireEvent.submit(form);
  await screen.findByRole('button', { name: /back to sign in/i });
  expect(document.querySelector('input[autocomplete="one-time-code"]')).not.toBeNull();
  expect(mockLoginWithSession).not.toHaveBeenCalled();
  expect(global.fetch).toHaveBeenCalledTimes(2);
});

test('mail unavailability has reviewed TR/EN copy without accepting arbitrary server details', () => {
  const message = 'Verification email is temporarily unavailable. Please try again later.';
  expect(authErrorMessage('tr', message, 'fallback')).toBe(
    'Doğrulama e-postası şu anda gönderilemiyor. Lütfen daha sonra tekrar deneyin.',
  );
  expect(authErrorMessage('en', message, 'fallback')).toBe(message);
  expect(authErrorMessage('en', 'synthetic-private-provider-error', 'fallback')).toBe('fallback');
});
