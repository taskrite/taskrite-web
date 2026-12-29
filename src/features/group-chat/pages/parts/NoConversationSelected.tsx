import React from 'react';
import clsx from 'clsx';
import { useI18n } from '@/context/LanguageContext';
import { translate } from '@/i18n';
import { StrokeIcon } from './StrokeIcon';

const SPEECH_BUBBLE =
  'M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z';

/** Fills the message area until a conversation is chosen from the list. */
export const NoConversationSelected: React.FC = () => {
  const { locale, t } = useI18n();
  return (
    <div className="flex h-full items-center justify-center">
      <div
        className={clsx(
          'mx-auto flex max-w-md flex-col items-center rounded-md border px-8 py-10 text-center',
          'border-slate-200 bg-white/85 dark:border-slate-800 dark:bg-slate-950/45',
        )}
      >
        <div
          className={clsx(
            'flex h-16 w-16 items-center justify-center rounded-md',
            'bg-slate-100 text-slate-500 dark:bg-slate-900 dark:text-slate-400',
          )}
        >
          <StrokeIcon className="h-8 w-8" strokeWidth="1.5" d={SPEECH_BUBBLE} />
        </div>
        <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.22em] text-tr-text-tertiary">
          {translate(locale, 'ui.groupChatPage.workspaceChat')}
        </p>
        <h3 className="mt-2 text-lg font-semibold tracking-[-0.02em] text-tr-text-primary">
          {t('groupChat.selectConversation')}
        </h3>
        <p className="mt-2 text-sm leading-6 text-tr-text-tertiary">
          {translate(locale, 'ui.groupChatPage.selectConversationReviewMessage')}
        </p>
      </div>
    </div>
  );
};
