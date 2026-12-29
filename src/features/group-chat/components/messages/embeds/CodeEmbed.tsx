import React from 'react';
import clsx from 'clsx';
import { translate } from '@/i18n';
import type { ParsedEmbedMessage } from '../../../types';
import { highlightCode } from '../../../utils/messages/codeHighlight';

type CodeSnippet = Extract<ParsedEmbedMessage, { type: 'code' }>['code'];

type CodeEmbedProps = {
  code: CodeSnippet;
  isDark: boolean;
  locale: string;
  onNotify: (message: string, type: 'success' | 'error' | 'info' | 'warning') => void;
};

function HeaderButton({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-md border px-2.5 py-1 text-[11px] font-semibold transition border-slate-200 text-slate-600 hover:bg-white dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
    >
      {children}
    </button>
  );
}

export function CodeEmbed({ code, locale, onNotify }: CodeEmbedProps) {
  const [expanded, setExpanded] = React.useState(false);

  const copyCode = () => {
    if (!navigator.clipboard) {
      onNotify(translate(locale, 'ui.messageEmbeds.couldNotCopyCode'), 'error');
      return;
    }

    navigator.clipboard
      .writeText(code.content)
      .then(() => onNotify(translate(locale, 'ui.messageEmbeds.codeCopied'), 'success'))
      .catch(() => onNotify(translate(locale, 'ui.messageEmbeds.couldNotCopyCode2'), 'error'));
  };

  return (
    <div className="my-2 w-full max-w-[38rem] overflow-hidden rounded-md border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
      <div className="flex items-center justify-between gap-3 border-b px-3 py-2 border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-900/80">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-sky-700 dark:text-sky-300">
            {(code.language || 'text').toUpperCase()}
          </p>
          {code.title && (
            <p className="mt-0.5 truncate text-xs font-semibold text-slate-800 dark:text-slate-200">{code.title}</p>
          )}
        </div>
        <HeaderButton onClick={() => setExpanded(current => !current)}>
          {translate(locale, expanded ? 'ui.messageEmbeds.collapse' : 'ui.messageEmbeds.expand')}
        </HeaderButton>
        <HeaderButton onClick={copyCode}>{translate(locale, 'ui.messageEmbeds.copy')}</HeaderButton>
      </div>
      <pre
        tabIndex={0}
        aria-label={code.title || code.language}
        className={clsx(
          expanded ? 'max-h-[32rem]' : 'max-h-80',
          'max-w-full overflow-auto p-3 text-[12px] leading-5 text-slate-800 dark:text-slate-200',
        )}
      >
        <code>
          {highlightCode(code.content, code.language).map((token, index) =>
            token.className ? (
              <span key={index} className={token.className}>
                {token.text}
              </span>
            ) : (
              <React.Fragment key={index}>{token.text}</React.Fragment>
            ),
          )}
        </code>
      </pre>
    </div>
  );
}
