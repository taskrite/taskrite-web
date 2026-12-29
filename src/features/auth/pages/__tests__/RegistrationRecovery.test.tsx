import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import Register from '../Register';

const mockNavigate = jest.fn();
jest.mock('react-router-dom', () => ({
  Link: ({ children, to, ...props }: any) => (
    <a href={to} {...props}>
      {children}
    </a>
  ),
  useNavigate: () => mockNavigate,
}));
jest.mock('@/context/AuthContext', () => ({ useAuth: () => ({ authStatus: 'unauthenticated', user: null }) }));
jest.mock('@/context/LanguageContext', () => ({
  useI18n: () => ({ locale: 'en', t: jest.requireActual('@/i18n').getT('en'), setLocale: jest.fn() }),
}));
jest.mock('@/config/deployment', () => ({ isSaaSDeployment: true }));

const originalFetch = global.fetch;
beforeEach(() => {
  jest.clearAllMocks();
});
afterEach(() => {
  global.fetch = originalFetch;
});

function fill(container: HTMLElement) {
  for (const [id, value] of Object.entries({
    workspaceName: 'Fixture',
    email: 'fixture@fixture.invalid',
    username: 'fixture',
    'register-password': 'SyntheticOnly123!',
  })) {
    fireEvent.change(container.querySelector(`#${id}`)!, { target: { value } });
  }
}

test.each(['failed', 'queued', 'sent'])(
  'saved account with %s delivery keeps recovery visible and prevents duplicate signup',
  async status => {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ userId: 1, productId: 1, verificationDeliveryStatus: status }),
    });
    global.fetch = fetchMock;
    const { container } = render(<Register />);
    fill(container);
    fireEvent.submit(container.querySelector('form')!);
    await screen.findByText(/Your account was created/);
    const recovery = screen.getByRole('link', { name: 'Continue to sign in' });
    expect(recovery).toHaveAttribute('href', '/login');
    expect(container.querySelector('button[type="submit"]')).not.toBeInTheDocument();
    fireEvent.submit(container.querySelector('form')!);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    // No consent is collected, so none may be claimed on the user's behalf.
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).not.toHaveProperty('termsAccepted');
    if (status !== 'sent') {
      expect(screen.getByText(/Your account was created/)).not.toHaveTextContent('The email was sent');
      expect(screen.getByText(/request a verification link/i)).toBeInTheDocument();
    }
    if (status === 'failed') expect(screen.getByRole('status')).toHaveAttribute('data-tone', 'warning');
  },
);

test('unknown registration response explains uncertain creation without claiming failure or success', async () => {
  global.fetch = jest.fn().mockRejectedValue(new TypeError('Synthetic network loss'));
  const { container } = render(<Register />);
  fill(container);
  fireEvent.submit(container.querySelector('form')!);
  await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(/could not confirm/i));
  expect(screen.getByRole('alert')).toHaveTextContent(/signing in before trying again/i);
  expect(screen.queryByText(/Your account was created/)).not.toBeInTheDocument();
});

test('a verified username conflict focuses its field and keeps the safe draft and password state', async () => {
  const fetchMock = jest.fn().mockResolvedValue({
    ok: false,
    status: 409,
    json: async () => ({ message: 'This username is already in use.' }),
  });
  global.fetch = fetchMock;
  const { container } = render(<Register />);
  fill(container);
  fireEvent.submit(container.querySelector('form')!);
  await screen.findByText('This username is already in use.');
  const username = container.querySelector('#username');
  expect(username).toHaveAttribute('aria-describedby', 'username-error');
  expect(username).toHaveFocus();
  expect(container.querySelector('#workspaceName')).toHaveValue('Fixture');
  expect(container.querySelector('#register-password')).not.toHaveAttribute('aria-invalid');
});
