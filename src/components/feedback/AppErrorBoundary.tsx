import React from 'react';
import { isChunkFailure, recordClientDiagnostic } from '@/lib/diagnostics/clientDiagnostics';
import { retryFailedImports } from '@/lib/browser/lazyWithRecovery';

type Props = {
  children: React.ReactNode;
  resetKey?: string;
  boundary: 'root' | 'route';
  locale?: string;
  theme?: 'light' | 'dark';
  reload?: () => void;
};
type State = { failed: boolean; chunk: boolean; correlationId: string; resetKey?: string };
function preferences() {
  try {
    return {
      locale: /(?:^|;\s*)preferredLanguage=tr(?:;|$)/.test(document.cookie) ? 'tr' : 'en',
      theme:
        document.documentElement.classList.contains('dark') || localStorage.getItem('theme') === 'dark'
          ? 'dark'
          : 'light',
    };
  } catch {
    return { locale: 'en', theme: 'light' };
  }
}

export class AppErrorBoundary extends React.Component<Props, State> {
  state: State = { failed: false, chunk: false, correlationId: '', resetKey: this.props.resetKey };
  static getDerivedStateFromError(error: unknown) {
    return { failed: true, chunk: isChunkFailure(error), correlationId: '' };
  }
  static getDerivedStateFromProps(props: Props, state: State) {
    return props.resetKey !== state.resetKey
      ? { failed: false, chunk: false, correlationId: '', resetKey: props.resetKey }
      : null;
  }
  componentDidCatch(error: unknown) {
    const correlationId = recordClientDiagnostic({
      kind: isChunkFailure(error) ? 'chunk-error' : 'render-error',
      boundary: this.props.boundary,
    });
    this.setState({ correlationId });
  }
  private retry = () => {
    retryFailedImports();
    this.setState({ failed: false, chunk: false, correlationId: '' });
  };
  render() {
    if (!this.state.failed) return this.props.children;
    const fallback = preferences();
    const tr = (this.props.locale ?? fallback.locale).startsWith('tr');
    const dark = (this.props.theme ?? fallback.theme) === 'dark';
    return (
      <section
        role="alert"
        aria-live="assertive"
        lang={tr ? 'tr' : 'en'}
        className={`flex min-h-[40vh] items-center justify-center p-6 ${dark ? 'bg-slate-900 text-slate-100' : 'bg-white text-slate-900'}`}
      >
        <div className="w-full max-w-lg space-y-4">
          <h1 className="text-xl font-semibold">{tr ? 'Bu ekran yüklenemedi' : 'This screen could not be loaded'}</h1>
          <p>
            {this.state.chunk
              ? tr
                ? 'Ekran dosyası yüklenemedi. Bağlantınızı kontrol edip tekrar deneyin veya sayfayı yenileyin.'
                : 'A screen file could not be loaded. Check your connection and retry, or reload the page.'
              : tr
                ? 'Beklenmeyen bir sorun oluştu. Ekranı tekrar açmayı deneyebilirsiniz.'
                : 'An unexpected problem occurred. You can try opening this screen again.'}
          </p>
          {this.state.correlationId && (
            <p className="break-all text-sm">
              {tr ? 'Hata kimliği' : 'Error ID'}: {this.state.correlationId}
            </p>
          )}
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              className="rounded-lg border border-current px-4 py-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
              onClick={this.retry}
            >
              {tr ? 'Tekrar dene' : 'Retry'}
            </button>
            <button
              type="button"
              className="rounded-lg border border-current px-4 py-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
              onClick={() => (this.props.reload ?? (() => window.location.reload()))()}
            >
              {tr ? 'Sayfayı yenile' : 'Reload page'}
            </button>
          </div>
        </div>
      </section>
    );
  }
}
