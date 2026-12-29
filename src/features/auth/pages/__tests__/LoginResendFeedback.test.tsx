import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import Login from '../Login';
import { LanguageProvider } from '@/context/LanguageContext';
jest.mock('react-router-dom', () => ({
  Link: ({ children, to, ...p }: any) => (
    <a href={to} {...p}>
      {children}
    </a>
  ),
  useNavigate: () => jest.fn(),
  useLocation: () => ({ pathname: '/login', state: null }),
}));
jest.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ authStatus: 'unauthenticated', user: null, loginWithSession: jest.fn() }),
}));
jest.mock('@/config/deployment', () => ({ isSaaSDeployment: true }));
const original = global.fetch;
afterEach(() => {
  global.fetch = original;
});
async function request(message?: string) {
  global.fetch = jest
    .fn()
    .mockResolvedValueOnce({ ok: false, json: async () => ({ message: 'EMAIL_NOT_VERIFIED' }) })
    .mockResolvedValueOnce({ ok: true, json: async () => ({ message }) });
  const view = render(
    <LanguageProvider initialLocale="en">
      <Login />
    </LanguageProvider>,
  );
  fireEvent.change(screen.getByLabelText('Username'), { target: { value: 'fixture' } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'SyntheticOnly123!' } });
  fireEvent.submit(view.container.querySelector('form')!);
  fireEvent.click(await screen.findByRole('button', { name: 'Send Verification Link' }));
}
test('failed delivery reported with HTTP200 is an error, not a green sent confirmation', async () => {
  await request('Verification email failed. Your account remains pending; retry later.');
  expect(await screen.findByRole('alert')).toHaveTextContent('Your account remains pending');
  expect(screen.queryByRole('status')).not.toBeInTheDocument();
});
test('unknown delivery response does not invent a sent email or renewed link lifetime', async () => {
  await request();
  expect(await screen.findByRole('status')).toHaveTextContent('Verification request received');
  expect(screen.getByRole('status')).not.toHaveTextContent('was sent');
  expect(screen.queryByText(/Creating a new link invalidates the previous one/)).not.toBeInTheDocument();
});
