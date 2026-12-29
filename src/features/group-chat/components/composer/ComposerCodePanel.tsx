import { translate } from '@/i18n';

const CODE_LANGUAGE_OPTIONS = [
  ['sql', 'SQL'],
  ['javascript', 'JavaScript'],
  ['typescript', 'TypeScript'],
  ['csharp', 'C#'],
  ['java', 'Java'],
  ['json', 'JSON'],
  ['html', 'HTML'],
  ['css', 'CSS'],
  ['bash', 'Bash'],
  ['text', 'Plain Text'],
] as const;

type ComposerCodePanelProps = {
  codeLanguage: string;
  codeTitle: string;
  codeContent: string;
  locale: string;
  isSendingMessage: boolean;
  onLanguageChange: (value: string) => void;
  onTitleChange: (value: string) => void;
  onContentChange: (value: string) => void;
  onCancel: () => void;
  onSend: () => void | Promise<void>;
};

export function ComposerCodePanel({
  codeLanguage,
  codeTitle,
  codeContent,
  locale,
  isSendingMessage,
  onLanguageChange,
  onTitleChange,
  onContentChange,
  onCancel,
  onSend,
}: ComposerCodePanelProps) {
  return (
    <div className="order-1 w-full rounded-md border p-2.5 border-slate-200 bg-white/90 dark:border-slate-800 dark:bg-slate-950/70">
      <div className="flex flex-wrap items-center gap-2">
        <label className="sr-only" htmlFor="chat-code-language">
          {translate(locale, 'common.language')}
        </label>
        <select
          id="chat-code-language"
          value={codeLanguage}
          onChange={event => onLanguageChange(event.target.value)}
          className="rounded-md border px-2 py-1.5 text-xs outline-none border-tr-border bg-tr-surface-muted text-tr-text-primary"
        >
          {CODE_LANGUAGE_OPTIONS.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <input
          value={codeTitle}
          onChange={event => onTitleChange(event.target.value)}
          placeholder={translate(locale, 'ui.composerCodePanel.optionalTitle')}
          className="min-w-[150px] flex-1 rounded-md border px-2 py-1.5 text-xs outline-none border-tr-border bg-tr-surface-muted text-tr-text-primary placeholder:text-tr-text-tertiary"
        />
      </div>
      <textarea
        value={codeContent}
        onChange={event => onContentChange(event.target.value)}
        placeholder={translate(locale, 'ui.composerCodePanel.writeCodeHere')}
        className="mt-2 max-h-56 min-h-[120px] w-full resize-y rounded-md border px-3 py-2 font-mono text-xs leading-5 outline-none border-tr-border bg-tr-surface-muted text-tr-text-primary placeholder:text-tr-text-tertiary"
      />
      <div className="mt-2 flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-md border px-3 py-1.5 text-xs font-semibold transition border-tr-border text-tr-text-secondary hover:bg-tr-surface-hover"
        >
          {translate(locale, 'ui.composerCodePanel.cancel')}
        </button>
        <button
          type="button"
          onClick={() => void onSend()}
          disabled={!codeContent.trim() || isSendingMessage}
          className="rounded-md bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {translate(locale, 'ui.composerCodePanel.sendCode')}
        </button>
      </div>
    </div>
  );
}
