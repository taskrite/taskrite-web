import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import Login from '../Login';
import Register from '../Register';
import AcceptInvite from '../AcceptInvite';
import VerifyEmail from '../VerifyEmail';
import { LanguageProvider } from '@/context/LanguageContext';
jest.mock('react-router-dom', () => ({
  Link: ({ children, to, ...props }: any) => (
    <a href={to} {...props}>
      {children}
    </a>
  ),
  useNavigate: () => jest.fn(),
  useLocation: () => ({ pathname: '/login', state: null }),
  useSearchParams: () => [new URLSearchParams('token=synthetic-test-token')],
}));
jest.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ authStatus: 'unauthenticated', user: null, loginWithSession: jest.fn() }),
}));
jest.mock('@/config/deployment', () => ({ isSaaSDeployment: true }));
const original = global.fetch;
beforeEach(() => {
  document.cookie = 'preferredLanguage=;max-age=0;path=/';
});
afterEach(() => {
  global.fetch = original;
  jest.useRealTimers();
});
test.each(['en', 'tr'] as const)(
  '%s login, recovery, registration, invitation and verification presentation',
  async locale => {
    const tr = locale === 'tr';
    global.fetch = jest
      .fn()
      .mockResolvedValue({ ok: false, json: async () => ({ message: 'Synthetic SqlException must not leak' }) });
    const page = render(
      <LanguageProvider initialLocale={locale}>
        <Login />
      </LanguageProvider>,
    );
    expect(screen.getByRole('button', { name: tr ? 'Giriş yap' : 'Sign In' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: tr ? 'Şifrenizi mi unuttunuz?' : 'Forgot password?' }));
    expect(screen.getByLabelText(tr ? 'E-posta adresi' : 'Email Address')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: tr ? 'Kod gönder' : 'Send Code' })).toBeInTheDocument();
    page.unmount();
    const register = render(
      <LanguageProvider initialLocale={locale}>
        <Register />
      </LanguageProvider>,
    );
    expect(screen.getByRole('button', { name: tr ? 'Çalışma alanı oluştur' : 'Create workspace' })).toBeInTheDocument();
    expect(screen.getByLabelText(new RegExp(tr ? 'Çalışma alanı adı' : 'Workspace name'))).toBeInTheDocument();
    register.unmount();
    const invite = render(
      <LanguageProvider initialLocale={locale}>
        <AcceptInvite />
      </LanguageProvider>,
    );
    expect(await screen.findByRole('alert')).not.toHaveTextContent('SqlException');
    expect(screen.getByRole('alert')).toHaveTextContent(tr ? 'Davet bulunamadı' : 'Invitation could not be found');
    invite.unmount();
    render(
      <LanguageProvider initialLocale={locale}>
        <VerifyEmail />
      </LanguageProvider>,
    );
    expect(
      await screen.findByText(
        tr
          ? 'E-posta doğrulanamadı. Bağlantı geçersiz veya süresi dolmuş olabilir.'
          : 'Email verification failed. The link may be invalid or expired.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(/SqlException/)).not.toBeInTheDocument();
  },
);
test.each(['en', 'tr'] as const)(
  '%s OTP keeps the server-driven flow and sixty-second resend countdown',
  async locale => {
    jest.useFakeTimers();
    global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => ({ tempToken: 'synthetic-test-only' }) });
    const view = render(
      <LanguageProvider initialLocale={locale}>
        <Login />
      </LanguageProvider>,
    );
    fireEvent.change(screen.getByLabelText(locale === 'tr' ? 'Kullanıcı adı' : 'Username'), {
      target: { value: 'synthetic' },
    });
    fireEvent.change(screen.getByLabelText(locale === 'tr' ? 'Şifre' : 'Password'), {
      target: { value: 'SyntheticOnly123!' },
    });
    await act(async () => fireEvent.submit(view.container.querySelector('form')!));
    expect(screen.getByText(locale === 'tr' ? 'Kimliğinizi doğrulayın' : 'Verify Your Identity')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: locale === 'tr' ? 'Yeni kod gönder' : 'Send a new code' }),
    ).not.toBeInTheDocument();
    expect(screen.getByText(/60/)).toBeInTheDocument();
    act(() => jest.advanceTimersByTime(1000));
    expect(screen.getByText(/59/)).toBeInTheDocument();
    for (let second = 0; second < 59; second++) act(() => jest.advanceTimersByTime(1000));
    expect(screen.getByRole('button', { name: locale === 'tr' ? 'Yeni kod gönder' : 'Send a new code' })).toBeEnabled();
    expect(global.fetch).toHaveBeenCalledTimes(1);
  },
);

test('changing public language translates stored safe errors without another auth request', async () => {
  global.fetch = jest
    .fn()
    .mockResolvedValue({ ok: false, json: async () => ({ message: 'synthetic technical failure' }) });
  const view = render(
    <LanguageProvider initialLocale="en">
      <Login />
    </LanguageProvider>,
  );
  fireEvent.change(screen.getByLabelText('Username'), { target: { value: 'synthetic' } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'SyntheticOnly123!' } });
  await act(async () => fireEvent.submit(view.container.querySelector('form')!));
  expect(screen.getByRole('alert')).toHaveTextContent('Username or password is incorrect.');
  fireEvent.click(screen.getByRole('button', { name: 'Türkçe' }));
  expect(screen.getByRole('alert')).toHaveTextContent('Kullanıcı adı veya şifre hatalı.');
  expect(global.fetch).toHaveBeenCalledTimes(1);
  document.cookie = 'preferredLanguage=;max-age=0;path=/';
});
