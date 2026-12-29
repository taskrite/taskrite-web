import './lib/diagnostics/silenceProductionConsole';
import React from 'react';
import ReactDOM from 'react-dom/client';
import { QueryClientProvider } from '@tanstack/react-query';
import './styles/index.css';
import App from './app/App';
import reportWebVitals from './lib/diagnostics/reportWebVitals';
import { queryClient } from './lib/query/queryClient';
import { installNavigationDiagnostics } from './lib/diagnostics/navigationDiagnostics';
import { installRefreshDiagnostics } from './lib/diagnostics/refreshDiagnostics';
import { removeLegacyScreenLockState } from './lib/browser/removeLegacyScreenLockState';
import { AppErrorBoundary } from './components/feedback/AppErrorBoundary';
import { installClientDiagnostics, recordClientDiagnostic } from './lib/diagnostics/clientDiagnostics';
import { loadLocale } from './i18n';
import { getInitialLocale } from './context/LanguageContext';
import { authFetch, getTokenSubject } from './lib/api/apiClient';
import { enableWorkspaceBootstrap } from './lib/api/workspaceBootstrap';
import API_URLS from './config/apiConfig';

removeLegacyScreenLockState();
// Startup reads arrive in one request instead of a chain of round trips.
enableWorkspaceBootstrap({ baseUrl: API_URLS.baseurl, fetch: url => authFetch(url), subject: getTokenSubject });
installRefreshDiagnostics();
installNavigationDiagnostics();
installClientDiagnostics();

const root = ReactDOM.createRoot(document.getElementById('root') as HTMLElement);
const renderApp = () =>
  root.render(
    <React.StrictMode>
      <AppErrorBoundary boundary="root">
        <QueryClientProvider client={queryClient}>
          <App />
        </QueryClientProvider>
      </AppErrorBoundary>
    </React.StrictMode>,
  );

// Load only the active dictionary before the first render. The English and Turkish dictionaries define exactly
// the same keys (codeHygiene.test.ts), so a Turkish session never needs the ~300 KB English chunk as a
// fallback; LanguageContext loads it only when the user switches to English.
const initialLocale = getInitialLocale('en');
loadLocale(initialLocale)
  .catch(() => {
    recordClientDiagnostic({ kind: 'chunk-error', boundary: 'root' });
    // Without the active dictionary the UI would show raw keys; English is the last resort.
    return initialLocale === 'en' ? undefined : loadLocale('en').catch(() => undefined);
  })
  .finally(renderApp);

// If you want to start measuring performance in your app, pass a function
// to log results (for example: reportWebVitals(console.log))
// or send to an analytics endpoint. Learn more: https://bit.ly/CRA-vitals
reportWebVitals(metric => recordClientDiagnostic({ kind: 'web-vital', metric: metric.name, value: metric.value }));
