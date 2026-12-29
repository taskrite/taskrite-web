import { translate } from '@/i18n';

const TONES = {
  dark: {
    backdrop: 'bg-black/60',
    card: 'border-slate-800 bg-slate-950 text-slate-100',
    hint: 'text-slate-400',
    close: 'text-slate-400 hover:bg-slate-900 hover:text-slate-100',
  },
  light: {
    backdrop: 'bg-slate-900/18',
    card: 'border-slate-200 bg-white text-slate-900',
    hint: 'text-slate-500',
    close: 'text-slate-500 hover:bg-slate-100 hover:text-slate-900',
  },
} as const;

type EmbeddedDetailNoticeProps = {
  theme: 'light' | 'dark';
  locale: string;
  /** Why the task could not be opened; without it the task is still loading. */
  error: string | null;
  onClose: () => void;
};

/** Stands in for a task opened over another page until its detail can be shown. */
export function EmbeddedDetailNotice({ theme, locale, error, onClose }: EmbeddedDetailNoticeProps) {
  const tone = TONES[theme];
  return (
    <div className={`fixed inset-0 z-50 flex items-center justify-center p-4 ${tone.backdrop}`}>
      <div className={`w-full max-w-md rounded-xl border px-5 py-4 shadow-2xl ${tone.card}`}>
        <div className="flex items-start gap-3">
          <div
            className={`mt-0.5 flex h-8 w-8 items-center justify-center rounded-lg ${error ? 'bg-red-500/10 text-red-500' : 'bg-blue-500/10 text-blue-500'}`}
          >
            {error ? (
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 9v4" />
                <path d="M12 17h.01" />
                <path d="M10.3 3.9 2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
              </svg>
            ) : (
              <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">{error || translate(locale, 'ui.taskManagement.loadingTaskDetail')}</p>
            <p className={`mt-1 text-xs leading-5 ${tone.hint}`}>
              {translate(locale, 'ui.taskManagement.currentWorkspaceContextPreserved')}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={translate(locale, 'common.close')}
            className={`rounded-lg p-2 ${tone.close}`}
          >
            <svg
              aria-hidden="true"
              className="h-4 w-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}
