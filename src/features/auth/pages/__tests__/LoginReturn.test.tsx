import React from 'react';
import { act, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { LoginRedirect } from '@/app/routes/routeGuards';
import { LanguageProvider } from '@/context/LanguageContext';
import Login from '../Login';

let mockSignedIn = false;
// Jest 27 cannot resolve the react-router/dom export; the memory router needs only the core package.
jest.mock('react-router-dom', () => {
  const { TextEncoder, TextDecoder } = jest.requireActual('util');
  Object.assign(global, { TextEncoder, TextDecoder });
  return jest.requireActual('react-router');
});
jest.mock('@/context/AuthContext', () => ({
  useAuth: () => ({
    authStatus: mockSignedIn ? 'authenticated' : 'unauthenticated',
    user: mockSignedIn ? { userId: 1 } : null,
  }),
}));

function CurrentPage() {
  const { pathname, search, hash } = useLocation();
  return <output>{`${pathname}${search}${hash}`}</output>;
}

const app = () => (
  <LanguageProvider initialLocale="en">
    <MemoryRouter initialEntries={['/crm/task/TR-12?tab=notes#comments']}>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="*" element={mockSignedIn ? <CurrentPage /> : <LoginRedirect />} />
      </Routes>
    </MemoryRouter>
  </LanguageProvider>
);

test('signing in leads back to the page that was asked for', async () => {
  mockSignedIn = false;
  const { rerender } = render(app());
  expect(screen.getByLabelText('Password')).toBeInTheDocument();
  mockSignedIn = true;
  await act(async () => rerender(app()));
  expect(screen.getByRole('status')).toHaveTextContent('/crm/task/TR-12?tab=notes#comments');
});
