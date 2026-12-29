import React from 'react';
import { translate } from '@/i18n';
import { useI18n } from '@/context/LanguageContext';
import { continueBulletList, continueNumberedList } from '../utils/composer/composerFormatting';
import { wrapSelection } from '../utils/messages/messageInlineFormat';
import type { ComposerDraft } from './useComposerDraft';
import type { MentionPicker } from './useMentionPicker';
import type { SharePicker } from './useSharePickers';
import { fitHeight, insertText, mentionTriggerAfter, placeCaret } from './logic/textareaEditing';

export type ComposerFormat = 'bold' | 'italic' | 'strike' | 'code' | 'bullet' | 'numbered' | 'link';

const LIST_PREFIXES: Partial<Record<ComposerFormat, string>> = { bullet: '- ', numbered: '1. ' };
const FORMAT_WRAPS: Partial<Record<ComposerFormat, { before: string; after: string }>> = {
  bold: { before: '**', after: '**' },
  italic: { before: '_', after: '_' },
  strike: { before: '~~', after: '~~' },
  code: { before: '`', after: '`' },
  link: { before: '', after: '' },
};
const FORMAT_SHORTCUTS: Record<string, ComposerFormat | undefined> = { b: 'bold', i: 'italic' };

/**
 * Typing one of these alone and pressing Enter opens the matching picker instead of sending it.
 * A Map, because the key is free text: a plain object would also "find" a message such as "constructor".
 */
const PICKER_COMMANDS = new Map<string, SharePicker>([
  ['/görev', 'task'],
  ['/gorev', 'task'],
  ['/task', 'task'],
  ['/kayıt', 'ticket'],
  ['/kayit', 'ticket'],
  ['/ticket', 'ticket'],
]);

type ComposerEditingOptions = {
  draft: Pick<ComposerDraft, 'text' | 'setText' | 'inputRef'>;
  mentions: MentionPicker;
  signalTyping: (text: string) => void;
  canShareTasks: boolean;
  openPicker: (picker: SharePicker) => void;
  send: () => void;
};

/** Everything that changes the composer's text: typing, shortcuts, lists, formatting, emoji and mentions. */
export function useComposerEditing({
  draft: { text, setText, inputRef },
  mentions,
  signalTyping,
  canShareTasks,
  openPicker,
  send,
}: ComposerEditingOptions) {
  const { locale } = useI18n();
  /** An input method (IME) is composing: its Enter picks a candidate and must not send. */
  const isComposingRef = React.useRef(false);

  /** The caret can only be placed once React has written the new value. */
  const setTextAndCaret = (value: string, caret: number) => {
    setText(value);
    window.setTimeout(() => {
      const textarea = inputRef.current;
      if (!textarea) return;
      placeCaret(textarea, caret);
      fitHeight(textarea);
    }, 0);
  };
  const selection = (textarea: HTMLTextAreaElement) => {
    const start = textarea.selectionStart ?? text.length;
    return { start, end: textarea.selectionEnd ?? start };
  };

  const handleChange = ({ target }: React.ChangeEvent<HTMLTextAreaElement>) => {
    setText(target.value);
    fitHeight(target);
    mentions.update(target.value, target.selectionStart || 0);
    signalTyping(target.value);
  };

  const insertListPrefix = (prefix: string) => {
    const textarea = inputRef.current;
    if (!textarea) {
      setText(current => `${current}${current && !current.endsWith('\n') ? '\n' : ''}${prefix}`);
      return;
    }
    const { start, end } = selection(textarea);
    const before = text.slice(0, start);
    const lineBreak = before && !before.endsWith('\n') ? '\n' : '';
    const { value, caret } = insertText(text, start, end, lineBreak + prefix);
    setTextAndCaret(value, caret);
  };

  const applyFormat = (format: ComposerFormat) => {
    const listPrefix = LIST_PREFIXES[format];
    if (listPrefix) {
      insertListPrefix(listPrefix);
      return;
    }
    const wrap = FORMAT_WRAPS[format];
    const textarea = inputRef.current;
    if (!wrap || !textarea) return;
    const result = wrapSelection(text, textarea.selectionStart, textarea.selectionEnd, {
      ...wrap,
      placeholder: translate(locale, `chatComposer.${format}Placeholder`),
    });
    setText(result.value);
    requestAnimationFrame(() => placeCaret(textarea, result.selectionStart, result.selectionEnd));
  };

  const insertEmoji = (emoji: string) => {
    const textarea = inputRef.current;
    if (!textarea) {
      setText(current => `${current}${emoji}`);
      return;
    }
    const { start, end } = selection(textarea);
    const { value, caret } = insertText(text, start, end, emoji);
    setTextAndCaret(value, caret);
  };

  const startMention = () => {
    const textarea = inputRef.current;
    const { start, end } = textarea ? selection(textarea) : { start: text.length, end: text.length };
    const trigger = mentionTriggerAfter(text.slice(0, start));
    const { value, caret } = insertText(text, start, end, trigger);
    setTextAndCaret(value, caret);
    mentions.openAt(caret - 1);
  };

  const selectMention = ({ username }: { username: string }) => {
    if (mentions.startIndex === -1) return;
    const before = text.slice(0, mentions.startIndex);
    const after = text.slice(inputRef.current?.selectionStart || text.length);
    const mention = `@${username} `;
    setText(before + mention + after);
    mentions.cancel();
    setTimeout(() => {
      if (inputRef.current) placeCaret(inputRef.current, before.length + mention.length);
    }, 0);
  };

  /** Enter inside a list starts the next item, or leaves the list when the item is empty. */
  const continueList = (textarea: HTMLTextAreaElement) => {
    const { start, end } = selection(textarea);
    if (start !== end) return false;
    const edit = continueBulletList(text, start) ?? continueNumberedList(text, start);
    if (!edit) return false;
    setTextAndCaret(edit.value, edit.caret);
    return true;
  };

  const requestedPicker = (): SharePicker | undefined => {
    const picker = PICKER_COMMANDS.get(text.trim().toLocaleLowerCase('tr'));
    return picker === 'task' && !canShareTasks ? undefined : picker;
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const format = FORMAT_SHORTCUTS[event.key.toLowerCase()];
    if (format && (event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey) {
      event.preventDefault();
      applyFormat(format);
      return;
    }

    const isEnter = event.key === 'Enter';
    const picker =
      isEnter && !event.shiftKey && !event.nativeEvent.isComposing && !mentions.open ? requestedPicker() : undefined;
    if (picker) {
      event.preventDefault();
      setText('');
      openPicker(picker);
      return;
    }

    if (mentions.visible) {
      mentions.handleKey(event, selectMention);
      return;
    }
    if (event.nativeEvent.isComposing || isComposingRef.current) return;
    if (event.key === 'Escape') {
      mentions.hide();
      mentions.clearQuery();
      return;
    }
    if (!isEnter) return;
    if (continueList(event.currentTarget)) {
      event.preventDefault();
      return;
    }
    if (event.shiftKey) return;
    event.preventDefault();
    send();
  };

  return {
    handleChange,
    handleKeyDown,
    handleCompositionStart: () => {
      isComposingRef.current = true;
    },
    handleCompositionEnd: () => {
      isComposingRef.current = false;
    },
    applyFormat,
    insertListPrefix,
    insertEmoji,
    startMention,
    selectMention,
  };
}
