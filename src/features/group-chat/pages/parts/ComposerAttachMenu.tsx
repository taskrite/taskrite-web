import React from 'react';
import clsx from 'clsx';
import { useI18n } from '@/context/LanguageContext';
import { translate } from '@/i18n';
import type { AttachMenu } from '../../hooks/useAttachMenu';
import type { SharePicker } from '../../hooks/useSharePickers';
import { StrokeIcon } from './StrokeIcon';

const PAPER_CLIP =
  'M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13';
const TICKET =
  'M15 5v2m0 4v2m0 4v2M5 5a2 2 0 00-2 2v3a2 2 0 110 4v3a2 2 0 002 2h14a2 2 0 002-2v-3a2 2 0 110-4V7a2 2 0 00-2-2H5z';

type ComposerAttachMenuProps = {
  menu: AttachMenu;
  canShareTasks: boolean;
  onToggle: () => void;
  onAttachFile: () => void;
  onOpenPicker: (picker: SharePicker) => void;
  onOpenEmoji: (anchor: HTMLElement) => void;
  onMention: () => void;
  onToggleCode: () => void;
  onInsertList: (prefix: string) => void;
};

type AttachItemProps = {
  /** Shown only where the toolbar has no room for its own button. */
  smallScreensOnly?: boolean;
  onClick: (event: React.MouseEvent<HTMLButtonElement>) => void;
  children: React.ReactNode;
};

const AttachItem: React.FC<AttachItemProps> = ({ smallScreensOnly = false, onClick, children }) => (
  <button
    type="button"
    onClick={onClick}
    className={clsx(
      'flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-xs font-semibold transition',
      smallScreensOnly && 'sm:hidden',
      'hover:bg-slate-50 dark:hover:bg-[#1D2940]',
    )}
  >
    {children}
  </button>
);

const CommandHint: React.FC<{ command: string }> = ({ command }) => (
  <span className="ml-auto text-[11px] font-normal text-tr-text-tertiary">/{command}</span>
);

/** The composer's "+" button and its menu: files, work items, code, and what the toolbar hides on small screens. */
export const ComposerAttachMenu: React.FC<ComposerAttachMenuProps> = ({
  menu: { open, triggerRef, close },
  canShareTasks,
  onToggle,
  onAttachFile,
  onOpenPicker,
  onOpenEmoji,
  onMention,
  onToggleCode,
  onInsertList,
}) => {
  const { locale } = useI18n();
  const label = translate(locale, 'ui.groupChatPage.writingTools');
  const closeThen = (action: () => void) => () => {
    close();
    action();
  };

  return (
    <div className="chat-composer-attach relative flex-shrink-0">
      <button
        type="button"
        onClick={onToggle}
        className={clsx(
          'inline-flex h-10 w-10 items-center justify-center rounded-xl border text-lg font-semibold transition',
          open
            ? 'border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-500/30 dark:bg-blue-500/15 dark:text-blue-200'
            : 'border-blue-100 bg-blue-50 text-blue-700 hover:bg-blue-100 dark:border-slate-700 dark:bg-[#0f1d31] dark:text-slate-300 dark:hover:bg-[#16243a] dark:hover:text-white',
        )}
        title={label}
        aria-label={label}
        aria-expanded={open}
        ref={triggerRef}
      >
        +
      </button>
      {open && (
        <div
          className={clsx(
            'absolute bottom-full left-0 z-40 mb-2 w-56 overflow-hidden rounded-md border p-1 shadow-xl',
            'border-slate-200 bg-white text-slate-800 shadow-slate-900/10 dark:border-[#263247] dark:bg-[#111827] dark:text-slate-200 dark:shadow-black/30',
          )}
        >
          <AttachItem onClick={closeThen(onAttachFile)}>
            <StrokeIcon className="h-4 w-4" strokeWidth="1.8" d={PAPER_CLIP} />
            {translate(locale, 'ui.groupChatPage.file2')}
          </AttachItem>
          {canShareTasks && (
            <AttachItem onClick={closeThen(() => onOpenPicker('task'))}>
              <span className="text-sm leading-none">+</span>
              {translate(locale, 'ui.groupChatPage.workItem')}
              <CommandHint command={translate(locale, 'chatComposer.taskCommand')} />
            </AttachItem>
          )}
          <AttachItem onClick={closeThen(() => onOpenPicker('ticket'))}>
            <StrokeIcon className="h-4 w-4" strokeWidth="1.8" d={TICKET} />
            {translate(locale, 'ui.groupChatPage.ticket2')}
            <CommandHint command={translate(locale, 'chatComposer.ticketCommand')} />
          </AttachItem>
          <AttachItem
            smallScreensOnly
            onClick={event => {
              close();
              onOpenEmoji(event.currentTarget);
            }}
          >
            <span className="text-base leading-none">{'\u{1F642}'}</span>
            {translate(locale, 'ui.groupChatPage.addEmoji')}
          </AttachItem>
          <AttachItem smallScreensOnly onClick={closeThen(onMention)}>
            <span className="text-sm font-semibold">@</span>
            {translate(locale, 'ui.groupChatPage.addMention')}
          </AttachItem>
          <AttachItem onClick={closeThen(onToggleCode)}>
            <span className="text-[12px] font-semibold">{'{ }'}</span>
            {translate(locale, 'ui.groupChatPage.insertCodeBlock')}
          </AttachItem>
          <button type="button" className="chat-mobile-format md:hidden" onClick={closeThen(() => onInsertList('- '))}>
            {translate(locale, 'ui.groupChatPage.bulletList2')}
          </button>
          <button type="button" className="chat-mobile-format md:hidden" onClick={closeThen(() => onInsertList('1. '))}>
            {translate(locale, 'ui.groupChatPage.numberedList2')}
          </button>
        </div>
      )}
    </div>
  );
};
