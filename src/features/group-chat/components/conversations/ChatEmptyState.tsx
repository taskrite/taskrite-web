import type { ReactNode } from 'react';
import { translate, type Locale } from '@/i18n';

type ChatEmptyStateProps = {
  locale: Locale;
  onNewMessage: () => void;
  onNewChannel: () => void;
  /** Absent for people who cannot add members to the workspace. */
  onInviteTeam?: () => void;
};

const glyph = (path: ReactNode) => (
  <span className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300">
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {path}
    </svg>
  </span>
);

/** First visit: no conversation yet. Three ways to start, and the shortcuts worth knowing. */
export function ChatEmptyState({ locale, onNewMessage, onNewChannel, onInviteTeam }: ChatEmptyStateProps) {
  const t = (key: string) => translate(locale, `chatEmpty.${key}`);
  const cards = [
    { key: 'message', icon: glyph(<path d="M4 5h16v11H8l-4 4z" />), onClick: onNewMessage },
    { key: 'channel', icon: glyph(<path d="M5 9h14M5 15h14M10 4L8 20M16 4l-2 16" />), onClick: onNewChannel },
    ...(onInviteTeam
      ? [
          {
            key: 'invite',
            icon: glyph(
              <>
                <circle cx="9" cy="8" r="3" />
                <path d="M3 20a6 6 0 0112 0M17 11v6M14 14h6" />
              </>,
            ),
            onClick: onInviteTeam,
          },
        ]
      : []),
  ];
  return (
    <div className="flex h-full items-center justify-center p-10">
      <div className="flex w-full max-w-[640px] flex-col gap-6">
        <div>
          <h2 className="mb-2 text-[26px] font-semibold text-tr-text-primary">{t('title')}</h2>
          <p className="leading-relaxed text-tr-text-secondary">{t('body')}</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          {cards.map(card => (
            <button
              key={card.key}
              type="button"
              onClick={card.onClick}
              className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-white p-[18px] text-left text-[14px] transition hover:border-blue-300 hover:bg-blue-50/40 dark:border-slate-800 dark:bg-slate-950 dark:hover:border-blue-500/50 dark:hover:bg-blue-500/5"
            >
              {card.icon}
              <b className="font-semibold text-tr-text-primary">{t(`${card.key}Title`)}</b>
              <span className="text-[13px] text-tr-text-tertiary">{t(`${card.key}Hint`)}</span>
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-4 border-t border-slate-200 pt-4 text-[13px] text-tr-text-tertiary dark:border-slate-800">
          <span>
            <b className="font-medium text-tr-text-secondary">Ctrl K</b> {t('shortcutSwitch')}
          </span>
          <span>
            <b className="font-medium text-tr-text-secondary">@</b> {t('shortcutMention')}
          </span>
          <span>
            <b className="font-medium text-tr-text-secondary">/{translate(locale, 'chatComposer.taskCommand')}</b>{' '}
            {t('shortcutTask')}
          </span>
        </div>
      </div>
    </div>
  );
}
