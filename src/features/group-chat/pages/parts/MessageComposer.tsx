import React from 'react';
import clsx from 'clsx';
import { useI18n } from '@/context/LanguageContext';
import { useTheme } from '@/context/ThemeContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { translate } from '@/i18n';
import { UPLOAD_ACCEPT } from '@/lib/files/uploadTypes';
import { ComposerCodePanel } from '../../components/composer/ComposerCodePanel';
import { ComposerReplyPreview } from '../../components/composer/ComposerReplyPreview';
import { MentionDropdown } from '../../components/composer/MentionDropdown';
import type { MessageComposerState } from '../../hooks/useMessageComposer';
import { ComposerAttachMenu } from './ComposerAttachMenu';
import { ComposerFormatBar } from './ComposerFormatBar';
import { ComposerToolbar } from './ComposerToolbar';
import { StrokeIcon } from './StrokeIcon';

type MessageComposerProps = { conversationTitle: string; composer: MessageComposerState };

const UploadStatus: React.FC<{ fileName: string }> = ({ fileName }) => {
  const { locale } = useI18n();
  const label = translate(locale, 'ui.groupChatPage.uploadingFile');
  return (
    <div
      className={clsx(
        'rounded-xl border px-3 py-2 text-xs',
        'border-blue-100 bg-blue-50/70 text-slate-600 dark:border-slate-800 dark:bg-slate-950/70 dark:text-slate-300',
      )}
    >
      <div className="flex items-center gap-2">
        <span className="h-2 w-2 rounded-full animate-pulse bg-blue-600 dark:bg-blue-300" />
        <span className="min-w-0 truncate">{fileName ? `${label} · ${fileName}` : label}</span>
        <span className="h-px flex-1 overflow-hidden rounded-full bg-tr-surface-hover">
          <span className="block h-full w-1/2 animate-pulse rounded-full bg-blue-500" />
        </span>
      </div>
    </div>
  );
};

type MessageInputProps = { conversationTitle: string } & Pick<MessageComposerState, 'draft' | 'mentions' | 'editing'>;

/** The text area with the "@name" suggestions above it. */
const MessageInput: React.FC<MessageInputProps> = ({ conversationTitle, draft, mentions, editing }) => {
  const { locale } = useI18n();
  const { theme } = useTheme();
  const { visible, suggestions, activeIndex, listId } = mentions;
  return (
    <div className="chat-composer-input relative min-w-0 px-1">
      <textarea
        ref={draft.inputRef}
        rows={1}
        className={clsx(
          'max-h-36 min-h-[38px] w-full resize-none overflow-y-auto border-0 bg-transparent px-1 py-2 text-[14px] leading-5 outline-none ring-0 transition focus:outline-none focus:ring-0',
          'text-tr-text-primary placeholder:text-tr-text-tertiary',
        )}
        value={draft.text}
        onChange={editing.handleChange}
        onKeyDown={editing.handleKeyDown}
        onCompositionStart={editing.handleCompositionStart}
        onCompositionEnd={editing.handleCompositionEnd}
        placeholder={translate(locale, 'auto.groupChat_channelPlaceholder', { title: conversationTitle })}
        title={translate(locale, 'ui.groupChatPage.enterSendsShiftEnter')}
        aria-label={translate(locale, 'chatConversation.message')}
        aria-autocomplete="list"
        aria-controls={visible ? listId : undefined}
        aria-activedescendant={visible && suggestions[activeIndex] ? `${listId}-${activeIndex}` : undefined}
      />
      {visible && (
        <MentionDropdown
          dropdownRef={mentions.dropdownRef}
          users={suggestions}
          selectedIndex={activeIndex}
          isDark={theme === 'dark'}
          id={listId}
          label={translate(locale, 'chatConversation.mentions')}
          onSelect={editing.selectMention}
        />
      )}
    </div>
  );
};

const SendButton: React.FC<{ sending: boolean; disabled: boolean }> = ({ sending, disabled }) => {
  const { locale } = useI18n();
  return (
    <button
      type="submit"
      aria-busy={sending}
      className="ml-auto lg:ml-0 flex h-10 flex-shrink-0 items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-40 sm:px-3.5"
      disabled={disabled}
      title={translate(locale, 'ui.groupChatPage.send')}
      aria-label={translate(locale, 'ui.groupChatPage.send2')}
    >
      {sending ? (
        <svg className="h-4 w-4 animate-spin" fill="none" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
        </svg>
      ) : (
        <>
          <span className="hidden sm:inline">{translate(locale, 'ui.groupChatPage.send3')}</span>
          <StrokeIcon className="h-4 w-4" strokeWidth="2.2" d="M5 12h14M13 6l6 6-6 6" />
        </>
      )}
    </button>
  );
};

/** Where the user writes: the text area, its tools, the reply target, a code snippet and the file upload. */
export const MessageComposer: React.FC<MessageComposerProps> = ({ conversationTitle, composer }) => {
  const { locale } = useI18n();
  const { theme } = useTheme();
  const workspace = getWorkspaceStyles(theme);
  const {
    canShareTasks,
    draft,
    mentions,
    attachMenu,
    editing,
    attachment,
    openPicker,
    openEmojiPicker,
    closeEmojiPicker,
  } = composer;
  const { sending, sendDraft, sendCode } = composer.sending;
  const { code, formatBar } = draft;

  return (
    <form
      onSubmit={event => {
        event.preventDefault();
        void sendDraft();
      }}
      className={clsx('chat-composer border-t px-2.5 py-2 sm:px-4', workspace.border, workspace.pageAltBg)}
    >
      <div className="mx-auto flex w-full flex-col gap-1.5 chat-reading-rail">
        {attachment.uploading && <UploadStatus fileName={attachment.fileName} />}
        {draft.replyingTo && (
          <ComposerReplyPreview message={draft.replyingTo} locale={locale} onCancel={() => draft.setReplyingTo(null)} />
        )}
        <div
          className={clsx(
            'chat-composer-shell flex flex-wrap items-end gap-1.5 rounded-xl border px-2 py-1.5 transition focus-within:ring-2',
            'border-slate-200 bg-white text-slate-500 focus-within:border-blue-300 focus-within:ring-blue-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-400 dark:focus-within:border-blue-500/60 dark:focus-within:ring-blue-500/20',
          )}
        >
          {formatBar.open && <ComposerFormatBar onFormat={editing.applyFormat} />}
          <MessageInput conversationTitle={conversationTitle} draft={draft} mentions={mentions} editing={editing} />
          <ComposerAttachMenu
            menu={attachMenu}
            canShareTasks={canShareTasks}
            onToggle={() => {
              attachMenu.toggle();
              closeEmojiPicker();
            }}
            onAttachFile={() => attachment.inputRef.current?.click()}
            onOpenPicker={openPicker}
            onOpenEmoji={openEmojiPicker}
            onMention={editing.startMention}
            onToggleCode={() => {
              code.setOpen(current => !current);
              closeEmojiPicker();
              mentions.hide();
            }}
            onInsertList={editing.insertListPrefix}
          />
          <input
            ref={attachment.inputRef}
            type="file"
            className="hidden"
            accept={UPLOAD_ACCEPT}
            onChange={event => {
              const file = event.target.files?.[0];
              if (file) void attachment.upload(file);
            }}
          />
          {code.open && (
            <div className="order-last w-full pt-1">
              <ComposerCodePanel
                codeLanguage={code.language}
                codeTitle={code.title}
                codeContent={code.content}
                locale={locale}
                isSendingMessage={sending}
                onLanguageChange={code.setLanguage}
                onTitleChange={code.setTitle}
                onContentChange={code.setContent}
                onCancel={() => {
                  code.setOpen(false);
                  code.clear();
                }}
                onSend={sendCode}
              />
            </div>
          )}
          <ComposerToolbar
            formatBarOpen={formatBar.open}
            canShareTasks={canShareTasks}
            onToggleFormatBar={() => {
              attachMenu.close();
              formatBar.toggle();
            }}
            onOpenEmoji={anchor => {
              attachMenu.close();
              openEmojiPicker(anchor);
            }}
            onMention={() => {
              attachMenu.close();
              editing.startMention();
            }}
            onShareTask={() => openPicker('task')}
          />
          <span
            className="mr-2 hidden min-w-0 flex-1 basis-0 self-center truncate whitespace-nowrap text-right text-[11px] text-tr-text-tertiary lg:block"
            aria-hidden="true"
          >
            {translate(locale, 'chatConversation.sendHint')}
          </span>
          <SendButton sending={sending} disabled={!draft.text.trim() || sending} />
        </div>
      </div>
    </form>
  );
};
