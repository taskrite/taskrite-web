import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import App from '../App';

let mockAuthenticated = false;
const mockWorkspaceLoaded = jest.fn();
jest.mock('react-router-dom', () => {
  const { TextEncoder, TextDecoder } = jest.requireActual('util');
  Object.assign(global, { TextEncoder, TextDecoder });
  const router = jest.requireActual('react-router');
  return {
    ...router,
    BrowserRouter: (props: any) => <router.MemoryRouter {...props} initialEntries={['/dashboard']} />,
  };
});
jest.mock('@/context/AuthContext', () => ({
  AuthProvider: ({ children }: any) => children,
  useAuth: () => ({
    authStatus: mockAuthenticated ? 'authenticated' : 'unauthenticated',
    user: mockAuthenticated ? { userId: 7 } : null,
  }),
}));
jest.mock('@/context/ThemeContext', () => ({
  ThemeProvider: ({ children }: any) => children,
  useTheme: () => ({ theme: 'light' }),
}));
jest.mock('@/context/ProductContext', () => ({
  ProductProvider: ({ children }: any) => children,
  useProduct: () => ({ currentProductId: 2, currentAccountId: 1 }),
}));
jest.mock('@/context/LanguageContext', () => ({
  LanguageProvider: ({ children }: any) => children,
  useI18n: () => ({ locale: 'en', t: (key: string) => key }),
}));
jest.mock('@/context/WorkspaceExperienceContext', () => ({
  WorkspaceExperienceProvider: ({ children }: any) => children,
}));
jest.mock('@/context/NotificationContext', () => ({
  NotificationProvider: ({ children }: any) => children,
  NotificationToaster: () => null,
}));
jest.mock('@/context/ChatHubContext', () => ({ ChatHubProvider: ({ children }: any) => children }));
jest.mock('@/features/group-chat/hooks/useAvailabilityPreference', () => ({
  AvailabilityPreferenceProvider: ({ children }: any) => children,
  useAvailabilityPreference: () => ({
    availability: null,
    saving: false,
    isConnected: false,
    setManualAvailability: async () => {},
  }),
}));
jest.mock('@/features/group-chat/context/ChatActivityContext', () => ({
  ChatActivityProvider: ({ children }: any) => children,
}));
jest.mock('@/features/voice-calls/context/VoiceCallProvider', () => ({
  VoiceCallProvider: ({ children }: any) => children,
}));
jest.mock('@/features/notifications/context/MessageContext', () => ({
  MessageProvider: ({ children }: any) => children,
}));
jest.mock('@/context/SidebarContext', () => ({ SidebarProvider: ({ children }: any) => children }));
jest.mock('@/features/global-search/components/GlobalSearch', () => ({ GlobalSearch: () => null }));
jest.mock('@/features/group-chat/components/messages/ChatMessageToasts', () => () => null);
jest.mock('@/features/auth/pages/Login', () => {
  const { Link } = require('react-router-dom');
  return () => (
    <main>
      <h1>Public login</h1>
      <Link to="/dashboard">Open dashboard</Link>
    </main>
  );
});
jest.mock('../layout/ResponsiveLayout', () => {
  mockWorkspaceLoaded();
  return () => (
    <main>
      <h1>Workspace shell</h1>
    </main>
  );
});

test('anonymous deep link uses login without importing workspace; authorized navigation loads it', async () => {
  const view = render(<App />);
  expect(await screen.findByRole('heading', { name: 'Public login' })).toBeInTheDocument();
  expect(mockWorkspaceLoaded).not.toHaveBeenCalled();
  mockAuthenticated = true;
  view.rerender(<App />);
  fireEvent.click(screen.getByRole('link', { name: 'Open dashboard' }));
  expect(await screen.findByRole('heading', { name: 'Workspace shell' })).toBeInTheDocument();
  expect(mockWorkspaceLoaded).toHaveBeenCalledTimes(1);
  mockAuthenticated = false;
  view.rerender(<App />);
  expect(await screen.findByRole('heading', { name: 'Public login' })).toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Workspace shell' })).not.toBeInTheDocument();
});
