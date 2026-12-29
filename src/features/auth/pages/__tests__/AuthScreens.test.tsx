import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import Login from '../Login';
import Register from '../Register';
import VerifyEmail from '../VerifyEmail';
import AcceptInvite from '../AcceptInvite';
import { AuthLayout } from '../../components/AuthLayout';
import { LanguageProvider } from '@/context/LanguageContext';
import { ThemeProvider } from '@/context/ThemeContext';

const mockNavigate = jest.fn();
const mockLogin = jest.fn();
let mockAuthenticated = false;
jest.mock('react-router-dom', () => ({
  Link: ({ children, to, ...props }: any) => (
    <a href={to} {...props}>
      {children}
    </a>
  ),
  useNavigate: () => mockNavigate,
  useLocation: () => ({ pathname: '/login', state: null }),
  useSearchParams: () => [new URLSearchParams('token=synthetic-only')],
}));
jest.mock('@/context/AuthContext', () => ({
  useAuth: () => ({
    authStatus: mockAuthenticated ? 'authenticated' : 'unauthenticated',
    user: mockAuthenticated ? { userId: 1, email: 'other@example.invalid' } : null,
    loginWithSession: mockLogin,
  }),
}));
jest.mock('@/config/deployment', () => ({ isSaaSDeployment: true }));
const originalFetch = global.fetch;
const response = (ok: boolean, body = {}) => ({ ok, json: async () => body });
const show = (page: React.ReactNode) =>
  render(
    <LanguageProvider initialLocale="en">
      <ThemeProvider>{page}</ThemeProvider>
    </LanguageProvider>,
  );
const change = (id: string, value: string) => fireEvent.change(document.getElementById(id)!, { target: { value } });
async function submit() {
  await act(async () => {
    fireEvent.submit(document.querySelector('form')!);
  });
}
async function startRecovery() {
  fireEvent.click(screen.getByRole('button', { name: 'Forgot password?' }));
  change('forgot-email', 'synthetic@example.invalid');
  await submit();
}
beforeEach(() => {
  jest.clearAllMocks();
  mockAuthenticated = false;
  localStorage.clear();
  document.cookie = 'preferredLanguage=;max-age=0;path=/';
});
afterEach(() => {
  global.fetch = originalFetch;
  jest.useRealTimers();
  document.documentElement.classList.remove('dark');
});

test.each(['light', 'dark'])('shared layout starts with persisted %s theme', theme => {
  localStorage.setItem('theme', theme);
  const view = show(
    <AuthLayout>
      <h1>Fixture</h1>
    </AuthLayout>,
  );
  expect(view.container.querySelector('.auth-page')).toHaveAttribute('data-auth-theme', theme);
  const logos = screen.getAllByAltText('TaskRite');
  expect(logos).toHaveLength(2);
  expect(logos[0].getAttribute('src')).toContain('taskritelogo-light.png');
  fireEvent.click(
    screen.getByRole('button', { name: theme === 'dark' ? 'Use light appearance' : 'Use dark appearance' }),
  );
  expect(view.container.querySelector('.auth-page')).toHaveAttribute(
    'data-auth-theme',
    theme === 'dark' ? 'light' : 'dark',
  );
  expect(localStorage.getItem('theme')).toBe(theme === 'dark' ? 'light' : 'dark');
});

test('registration keeps ordered fields, optional names and safe validation', async () => {
  global.fetch = jest.fn();
  show(<Register />);
  expect(Array.from(document.querySelectorAll('form input')).map(input => input.id)).toEqual([
    'workspaceName',
    'name',
    'surname',
    'email',
    'username',
    'register-password',
  ]);
  expect(document.getElementById('workspaceName')).toHaveAttribute('aria-required', 'true');
  expect(document.getElementById('name')).not.toHaveAttribute('aria-required');
  expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  await submit();
  expect(screen.getByRole('alert')).toBeInTheDocument();
  expect(global.fetch).not.toHaveBeenCalled();
  expect(document.getElementById('workspaceName')).toHaveAttribute('aria-describedby', 'workspaceName-error');
  expect(document.getElementById('workspaceName')).toHaveFocus();
  // Every missing required field is marked at once, not only the first one.
  for (const id of ['email', 'username'])
    expect(document.getElementById(id)).toHaveAttribute('aria-describedby', `${id}-error`);
  expect(document.getElementById('register-password')).toHaveAttribute(
    'aria-describedby',
    'register-password-help register-password-error',
  );
  expect(document.getElementById('register-password')).toHaveAttribute('aria-invalid', 'true');
  expect(document.getElementById('name')).not.toHaveAttribute('aria-invalid');
  fireEvent.change(document.getElementById('email')!, { target: { value: 'a@b.co' } });
  expect(document.getElementById('email')).not.toHaveAttribute('aria-invalid');
  expect(document.getElementById('username')).toHaveAttribute('aria-describedby', 'username-error');
});

test('sign-in keeps loading protection, username payload and credentialed OTP exchange', async () => {
  let complete!: (value: any) => void;
  const fetchMock = jest
    .fn()
    .mockImplementationOnce(
      () =>
        new Promise(resolve => {
          complete = resolve;
        }),
    )
    .mockResolvedValueOnce(
      response(true, { accessToken: 'synthetic-access', name: 'Fixture', email: 'synthetic@example.invalid' }),
    );
  global.fetch = fetchMock;
  show(<Login />);
  change('login-username', 'fixture');
  change('login-password', 'SyntheticOnly123!');
  fireEvent.submit(document.querySelector('form')!);
  expect(document.querySelector('button[type=submit]')).toBeDisabled();
  fireEvent.submit(document.querySelector('form')!);
  expect(fetchMock).toHaveBeenCalledTimes(1);
  await act(async () => complete(response(true, { tempToken: 'synthetic-challenge' })));
  const otp = document.querySelector('input[autocomplete="one-time-code"]')!;
  fireEvent.paste(otp, { clipboardData: { getData: () => '12a34 56 78' } });
  expect(otp).toHaveValue('123456');
  expect(otp).toHaveAttribute('inputmode', 'numeric');
  await submit();
  expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ username: 'fixture', password: 'SyntheticOnly123!' });
  expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ tempToken: 'synthetic-challenge', code: '123456' });
  expect(fetchMock.mock.calls[1][1].credentials).toBe('include');
  expect(mockLogin).toHaveBeenCalledWith({
    accessToken: 'synthetic-access',
    name: 'Fixture',
    email: 'synthetic@example.invalid',
  });
  expect(mockNavigate).toHaveBeenCalledWith('/');
});

test('invalid login focuses safe feedback and visibility toggle preserves password manager metadata', async () => {
  global.fetch = jest.fn().mockResolvedValue(response(false, { message: 'Synthetic SqlException must never appear' }));
  show(<Login />);
  change('login-username', 'fixture');
  change('login-password', 'SyntheticOnly123!');
  fireEvent.click(screen.getByRole('button', { name: 'Show password' }));
  expect(document.getElementById('login-password')).toHaveAttribute('type', 'text');
  expect(document.getElementById('login-password')).toHaveAttribute('autocomplete', 'current-password');
  expect(screen.getByRole('button', { name: 'Hide password' })).toHaveAttribute('aria-pressed', 'true');
  await submit();
  expect(screen.getByRole('alert')).toHaveFocus();
  expect(screen.getByRole('alert')).not.toHaveTextContent('SqlException');
  expect(document.getElementById('login-username')).toHaveAttribute('aria-describedby', 'login-error');
});

test.each(['invalid', 'expired'])('recovery %s code retains input and cannot reach password stage', async failure => {
  global.fetch = jest
    .fn()
    .mockResolvedValueOnce(response(true))
    .mockResolvedValueOnce(response(false, { message: failure }));
  show(<Login />);
  await startRecovery();
  change('forgot-otp', '123456');
  await submit();
  expect(document.getElementById('forgot-otp')).toHaveValue('123456');
  expect(document.getElementById('new-password')).not.toBeInTheDocument();
  expect(screen.getByRole('alert')).toHaveFocus();
});

test('recovery resend uses existing endpoint only after sixty-second UX countdown', async () => {
  jest.useFakeTimers();
  const fetchMock = jest.fn().mockResolvedValue(response(true));
  global.fetch = fetchMock;
  show(<Login />);
  await startRecovery();
  expect(screen.queryByRole('button', { name: 'Resend verification code' })).not.toBeInTheDocument();
  for (let i = 0; i < 60; i++) act(() => jest.advanceTimersByTime(1000));
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Resend verification code' })));
  expect(fetchMock).toHaveBeenCalledTimes(2);
  expect(fetchMock.mock.calls[1][0]).toBe(fetchMock.mock.calls[0][0]);
  expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ email: 'synthetic@example.invalid' });
  expect(screen.queryByRole('button', { name: 'Resend verification code' })).not.toBeInTheDocument();
});

test.each([true, false])('password reset success=%s keeps token and confirmation contract', async ok => {
  jest.useFakeTimers();
  const fetchMock = jest
    .fn()
    .mockResolvedValueOnce(response(true))
    .mockResolvedValueOnce(response(true, { resetToken: 'synthetic-reset' }))
    .mockResolvedValueOnce(response(ok, { success: ok }));
  global.fetch = fetchMock;
  show(<Login />);
  await startRecovery();
  change('forgot-otp', '123456');
  await submit();
  change('new-password', 'SyntheticOnly123!');
  change('confirm-password', 'SyntheticOnly123!');
  await submit();
  expect(JSON.parse(fetchMock.mock.calls[2][1].body)).toEqual({
    email: 'synthetic@example.invalid',
    resetToken: 'synthetic-reset',
    newPassword: 'SyntheticOnly123!',
    confirmPassword: 'SyntheticOnly123!',
  });
  if (ok) {
    expect(screen.getByRole('status')).toBeInTheDocument();
    act(() => jest.advanceTimersByTime(2000));
    expect(document.getElementById('login-username')).toBeInTheDocument();
  } else {
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(document.getElementById('new-password')).toHaveValue('SyntheticOnly123!');
  }
});

test('recovery back and refresh start at login without persisting codes or reset tokens', async () => {
  global.fetch = jest.fn().mockResolvedValue(response(true));
  const page = show(<Login />);
  await startRecovery();
  change('forgot-otp', '123456');
  fireEvent.click(screen.getByRole('button', { name: 'Back to sign in' }));
  expect(document.getElementById('login-username')).toBeInTheDocument();
  page.unmount();
  show(<Login />);
  expect(document.getElementById('forgot-otp')).not.toBeInTheDocument();
  expect(Object.values(localStorage)).not.toContain('123456');
});

test('authenticated users retain existing root redirect', () => {
  mockAuthenticated = true;
  show(<Login />);
  expect(mockNavigate).toHaveBeenCalledWith('/');
});

test('verification success keeps three-second login redirect and single verification request across theme changes', async () => {
  jest.useFakeTimers();
  global.fetch = jest.fn().mockResolvedValue(response(true, { success: true }));
  show(<VerifyEmail />);
  await act(async () => {});
  expect(screen.getByRole('status')).toHaveTextContent(/verified/i);
  fireEvent.click(screen.getByRole('button', { name: 'Use dark appearance' }));
  expect(global.fetch).toHaveBeenCalledTimes(1);
  act(() => jest.advanceTimersByTime(3000));
  expect(mockNavigate).toHaveBeenCalledWith('/login', { replace: true, state: { emailVerified: true } });
});

test('leaving OTP discards a verification response delivered after returning to login', async () => {
  let finish!: (value: unknown) => void;
  const fetchMock = jest
    .fn()
    .mockResolvedValueOnce(response(true, { tempToken: 'fixture-challenge' }))
    .mockImplementationOnce(
      () =>
        new Promise(resolve => {
          finish = resolve;
        }),
    );
  global.fetch = fetchMock;
  show(<Login />);
  change('login-username', 'fixture');
  change('login-password', 'SyntheticOnly123!');
  await submit();
  change('login-otp', '123456');
  fireEvent.submit(document.querySelector('form')!);
  fireEvent.click(screen.getByRole('button', { name: 'Back to sign in' }));
  expect(fetchMock.mock.calls[1][1].signal.aborted).toBe(true);
  await act(async () => {
    finish(response(true, { accessToken: 'fixture-access' }));
  });
  expect(mockLogin).not.toHaveBeenCalled();
  expect(mockNavigate).not.toHaveBeenCalled();
  expect(document.getElementById('login-password')).toHaveValue('');
});

test('a complete OTP code is verified once without pressing the button', async () => {
  const fetchMock = jest
    .fn()
    .mockResolvedValueOnce(response(true, { tempToken: 'fixture-challenge' }))
    .mockResolvedValueOnce(response(false, { message: 'The verification code is invalid or has expired.' }));
  global.fetch = fetchMock;
  show(<Login />);
  change('login-username', 'fixture');
  change('login-password', 'SyntheticOnly123!');
  await submit();
  await act(async () => {
    change('login-otp', '12345');
  });
  expect(fetchMock).toHaveBeenCalledTimes(1);
  await act(async () => {
    change('login-otp', '123456');
  });
  expect(fetchMock).toHaveBeenCalledTimes(2);
  expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toMatchObject({ code: '123456' });
  // The rejected code is not retried by itself.
  await act(async () => {
    await Promise.resolve();
  });
  expect(fetchMock).toHaveBeenCalledTimes(2);
});

test('a rate-limited sign-in says how long to wait and does not mark the fields as wrong', async () => {
  global.fetch = jest.fn().mockResolvedValueOnce({
    ok: false,
    status: 429,
    headers: new Headers(),
    json: async () => ({ message: 'Too many login attempts. Retry in 45 seconds.' }),
  });
  show(<Login />);
  change('login-username', 'fixture');
  change('login-password', 'SyntheticOnly123!');
  await submit();
  expect(screen.getByRole('alert')).toHaveTextContent('Too many attempts. Try again in 45 seconds.');
  expect(document.getElementById('login-username')).not.toHaveAttribute('aria-invalid');
  expect(document.getElementById('login-password')).not.toHaveAttribute('aria-invalid');
});

test('changing the recovery email discards the first request even if it resolves last', async () => {
  let finish!: (value: unknown) => void;
  const fetchMock = jest
    .fn()
    .mockImplementationOnce(
      () =>
        new Promise(resolve => {
          finish = resolve;
        }),
    )
    .mockResolvedValueOnce(response(true));
  global.fetch = fetchMock;
  show(<Login />);
  fireEvent.click(screen.getByRole('button', { name: 'Forgot password?' }));
  change('forgot-email', 'first@example.invalid');
  fireEvent.submit(document.querySelector('form')!);
  change('forgot-email', 'second@example.invalid');
  expect(fetchMock.mock.calls[0][1].signal.aborted).toBe(true);
  await submit();
  await act(async () => {
    finish(response(true));
  });
  expect(screen.getByText('second@example.invalid')).toBeVisible();
  expect(screen.queryByText('first@example.invalid')).not.toBeInTheDocument();
});

test('a recovery reset rejects a seven-character password before sending the token', async () => {
  const fetchMock = jest
    .fn()
    .mockResolvedValueOnce(response(true))
    .mockResolvedValueOnce(response(true, { resetToken: 'synthetic-reset' }));
  global.fetch = fetchMock;
  show(<Login />);
  await startRecovery();
  change('forgot-otp', '123456');
  await submit();
  change('new-password', 'abcdefg');
  change('confirm-password', 'abcdefg');
  await submit();
  expect(screen.getByRole('alert')).toHaveTextContent(/at least 8 characters/i);
  expect(fetchMock).toHaveBeenCalledTimes(2);
});

test('email verification requires the explicit server success result', async () => {
  global.fetch = jest.fn().mockResolvedValue(response(true));
  show(<VerifyEmail />);
  expect(await screen.findByRole('alert')).toHaveTextContent(/email verification failed/i);
  expect(mockNavigate).not.toHaveBeenCalled();
});

test('OTP resend serializes rapid activation and honors the server retry interval', async () => {
  jest.useFakeTimers();
  let finish!: (value: unknown) => void;
  const fetchMock = jest
    .fn()
    .mockResolvedValueOnce(response(true, { tempToken: 'fixture-challenge' }))
    .mockImplementationOnce(
      () =>
        new Promise(resolve => {
          finish = resolve;
        }),
    );
  global.fetch = fetchMock;
  show(<Login />);
  change('login-username', 'fixture');
  change('login-password', 'SyntheticOnly123!');
  await submit();
  for (let second = 0; second < 60; second++) act(() => jest.advanceTimersByTime(1000));
  const resend = screen.getByRole('button', { name: 'Send a new code' });
  fireEvent.click(resend);
  fireEvent.click(resend);
  expect(fetchMock).toHaveBeenCalledTimes(2);
  await act(async () => {
    finish({ ...response(false), status: 429, headers: new Headers({ 'Retry-After': '90' }) });
  });
  expect(screen.getByRole('alert')).toHaveTextContent(/too many attempts\. try again in 2 minutes/i);
  expect(screen.getByText(/you can request a new code in 90 seconds/i)).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Send a new code' })).not.toBeInTheDocument();
});

test('opening an invite under another account does not expose anonymous acceptance or mutate membership', async () => {
  mockAuthenticated = true;
  const fetchMock = jest.fn().mockResolvedValue(
    response(true, {
      email: 'fixture@example.invalid',
      productName: 'Fixture workspace',
      roleName: 'Member',
      userExists: true,
    }),
  );
  global.fetch = fetchMock;
  show(<AcceptInvite />);
  expect(await screen.findByText(/account that matches this invitation/i)).toBeVisible();
  expect(document.querySelector('form')).not.toBeInTheDocument();
  expect(fetchMock.mock.calls.every(([, options]) => options?.method !== 'POST')).toBe(true);
  expect(mockNavigate).not.toHaveBeenCalled();
});
