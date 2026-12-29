import React from 'react';
import clsx from 'clsx';
import { useI18n } from '@/context/LanguageContext';
import { translate } from '@/i18n';
import { StrokeIcon } from './StrokeIcon';

type ComposerToolbarProps = {
  formatBarOpen: boolean;
  canShareTasks: boolean;
  onToggleFormatBar: () => void;
  onOpenEmoji: (anchor: HTMLElement) => void;
  onMention: () => void;
  onShareTask: () => void;
};

type ToolButtonProps = {
  label: string;
  /** Set for a button that switches something on and off. */
  pressed?: boolean;
  onClick: (event: React.MouseEvent<HTMLButtonElement>) => void;
  children: React.ReactNode;
};

const ToolButton: React.FC<ToolButtonProps> = ({ label, pressed, onClick, children }) => (
  <button
    type="button"
    onClick={onClick}
    aria-pressed={pressed}
    className={clsx(
      'hidden h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl transition sm:flex',
      pressed
        ? 'bg-blue-50 text-blue-700 dark:bg-slate-800 dark:text-white'
        : 'text-slate-500 hover:bg-blue-50 hover:text-blue-700 dark:hover:bg-slate-800 dark:hover:text-white dark:text-inherit',
    )}
    title={label}
    aria-label={label}
  >
    {children}
  </button>
);

/** The writing tools between the "+" menu and the send button. */
export const ComposerToolbar: React.FC<ComposerToolbarProps> = ({
  formatBarOpen,
  canShareTasks,
  onToggleFormatBar,
  onOpenEmoji,
  onMention,
  onShareTask,
}) => {
  const { locale } = useI18n();
  return (
    <>
      <ToolButton label={translate(locale, 'chatComposer.format')} pressed={formatBarOpen} onClick={onToggleFormatBar}>
        <StrokeIcon className="h-[18px] w-[18px]" strokeWidth="1.8" d="M6 20l6-16 6 16M8.5 14h7" hidden />
      </ToolButton>
      <ToolButton
        label={translate(locale, 'ui.groupChatPage.addEmoji')}
        onClick={event => onOpenEmoji(event.currentTarget)}
      >
        <span className="text-base leading-none">{'\u{1F642}'}</span>
      </ToolButton>
      <ToolButton label={translate(locale, 'ui.groupChatPage.addMention')} onClick={onMention}>
        <span className="text-sm font-semibold">@</span>
      </ToolButton>
      {canShareTasks && (
        <>
          <span
            className="mx-1.5 hidden h-5 w-px self-center bg-slate-200 dark:bg-slate-700 md:block"
            aria-hidden="true"
          />
          {/* Share a task straight from the toolbar, as in the design (also in the + menu). */}
          <button
            type="button"
            onClick={onShareTask}
            className="hidden h-9 flex-shrink-0 items-center gap-1.5 rounded-xl px-2.5 text-[13px] text-slate-600 transition hover:bg-blue-50 hover:text-blue-700 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white md:flex"
            title={translate(locale, 'ui.groupChatPage.workItem')}
          >
            <svg
              className="h-4 w-4"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth="1.8"
              aria-hidden="true"
            >
              <rect x="4" y="4" width="16" height="16" rx="3" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M8.5 12l2.5 2.5 4.5-5" />
            </svg>
            {translate(locale, 'chatConversation.taskShort')}
          </button>
        </>
      )}
    </>
  );
};
