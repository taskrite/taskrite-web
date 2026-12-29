import { translate, translateFor } from '@/i18n';
import type React from 'react';
import { useId } from 'react';

type TaskDescriptionEditorProps = {
  textareaRef: React.RefObject<HTMLTextAreaElement | null>;
  description: string;
  locale: string;
  t: (key: string) => string;
  onChange: (description: string) => void;
};

type FormatAction = 'bold' | 'italic' | 'code' | 'bullet';

export default function TaskDescriptionEditor({
  textareaRef,
  description,
  locale,
  t,
  onChange,
}: TaskDescriptionEditorProps) {
  const editorId = useId();
  const isTurkish = locale.startsWith('tr');

  const applyFormat = (action: FormatAction) => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const before = description.substring(0, start);
    const selected = description.substring(start, end);
    const after = description.substring(end);

    if (action === 'bold') {
      onChange(`${before}**${selected}**${after}`);
      return;
    }

    if (action === 'italic') {
      onChange(`${before}*${selected}*${after}`);
      return;
    }

    if (action === 'code') {
      onChange(`${description.substring(0, start)}\`\`\`\n\n\`\`\`${description.substring(start)}`);
      return;
    }

    onChange(`${description.substring(0, start)}- ${description.substring(start)}`);
  };

  return (
    <div className="mt-4">
      <label
        htmlFor={editorId}
        className={`mb-2 block text-[12px] font-bold uppercase tracking-[0.12em] text-slate-600 dark:text-slate-400`}
      >
        {t('taskManagement.descLabelModal')}
      </label>

      <div className={`rounded-lg border p-2 border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/75`}>
        <div className={`flex flex-wrap items-center gap-2 px-1 pb-2 border-b border-tr-border`}>
          <div className={`text-[11px] font-bold uppercase tracking-[0.16em] text-tr-text-tertiary`}>
            {translate(locale, 'ui.taskDescriptionEditor.formatting')}
          </div>

          <div
            className={`inline-flex items-center rounded-md p-0.5 border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-950/80`}
          >
            <ToolbarButton
              title={translateFor(isTurkish, 'ui.taskDescriptionEditor.bold')}
              onClick={() => applyFormat('bold')}
            >
              <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                <path d="M6 4.75A.75.75 0 016.75 4h4.125a3.125 3.125 0 011.88 5.622A3.375 3.375 0 0111.5 16H6.75A.75.75 0 016 15.25V4.75zm1.5.75v3.5h3.375a1.625 1.625 0 100-3.25H7.5zm0 5v4h4a1.875 1.875 0 100-3.75h-4z" />
              </svg>
            </ToolbarButton>
            <ToolbarButton
              title={translateFor(isTurkish, 'ui.taskDescriptionEditor.italic')}
              onClick={() => applyFormat('italic')}
            >
              <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                <path d="M8.75 4a.75.75 0 000 1.5h1.19l-2.69 9H6a.75.75 0 000 1.5h4.5a.75.75 0 000-1.5H9.31l2.69-9H13.5a.75.75 0 000-1.5h-4.75z" />
              </svg>
            </ToolbarButton>
            <ToolbarButton
              title={translateFor(isTurkish, 'ui.taskDescriptionEditor.codeBlock')}
              onClick={() => applyFormat('code')}
            >
              <svg
                className="h-4 w-4"
                viewBox="0 0 20 20"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M7.25 5.75L3.75 10l3.5 4.25M12.75 5.75L16.25 10l-3.5 4.25M11 4.75L9 15.25"
                />
              </svg>
            </ToolbarButton>
            <ToolbarButton
              title={translateFor(isTurkish, 'ui.taskDescriptionEditor.bulletList')}
              onClick={() => applyFormat('bullet')}
            >
              <svg
                className="h-4 w-4"
                viewBox="0 0 20 20"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                aria-hidden="true"
              >
                <path strokeLinecap="round" d="M7 6.5h8M7 10h8M7 13.5h8" />
                <circle cx="4.25" cy="6.5" r="0.9" fill="currentColor" stroke="none" />
                <circle cx="4.25" cy="10" r="0.9" fill="currentColor" stroke="none" />
                <circle cx="4.25" cy="13.5" r="0.9" fill="currentColor" stroke="none" />
              </svg>
            </ToolbarButton>
          </div>

          <span
            className={`ml-auto inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] ring-1 bg-slate-100 text-slate-600 ring-slate-200/80 dark:bg-slate-900/85 dark:text-slate-300 dark:ring-slate-800`}
          >
            <svg
              className="h-3 w-3"
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              aria-hidden="true"
            >
              <circle cx="10" cy="10" r="6.75" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M10 8v4m0-6h.01" />
            </svg>
            Markdown
          </span>
        </div>

        <textarea
          id={editorId}
          ref={textareaRef}
          value={description}
          /* Grows with the text (a template is ~15 lines) up to a cap, then scrolls; still resizable by hand. */
          rows={Math.min(18, Math.max(5, description.split('\n').length + 1))}
          onChange={event => onChange(event.target.value)}
          className={`mt-2 min-h-32 w-full resize-y rounded-md border-0 px-3 py-2 text-sm transition-all focus:ring-2 border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 focus:border-sky-400 focus:ring-sky-500/15 dark:border-slate-800 dark:bg-slate-900 dark:text-white dark:placeholder:text-slate-500 dark:focus:border-sky-500 dark:focus:ring-sky-500/20`}
          placeholder={t('taskManagement.descPlaceholder')}
          style={{ whiteSpace: 'pre-wrap', wordWrap: 'break-word' }}
        />
      </div>
    </div>
  );
}

type ToolbarButtonProps = {
  title: string;
  children: React.ReactNode;
  onClick: () => void;
};

function ToolbarButton({ title, children, onClick }: ToolbarButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex h-8 w-8 items-center justify-center rounded-md transition-all text-slate-600 hover:bg-white hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white`}
      title={title}
      aria-label={title}
    >
      {children}
    </button>
  );
}
