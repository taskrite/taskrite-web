import React from 'react';
import type { ChatMessage } from '../types';

const DEFAULT_CODE_LANGUAGE = 'sql';

/**
 * The unsent message: its text, what it replies to, and the code snippet written next to it.
 * The page keeps it, so the composer's options survive a visit to the conversation list.
 */
export function useComposerDraft(conversationIdentity: string | null) {
  const [text, setText] = React.useState('');
  const [replyingTo, setReplyingTo] = React.useState<ChatMessage | null>(null);
  const [codeOpen, setCodeOpen] = React.useState(false);
  const [codeLanguage, setCodeLanguage] = React.useState(DEFAULT_CODE_LANGUAGE);
  const [codeTitle, setCodeTitle] = React.useState('');
  const [codeContent, setCodeContent] = React.useState('');
  const [formatBarOpen, setFormatBarOpen] = React.useState(false);
  const inputRef = React.useRef<HTMLTextAreaElement>(null);

  const clearCode = React.useCallback(() => {
    setCodeTitle('');
    setCodeContent('');
  }, []);
  const clearText = React.useCallback(() => {
    setText('');
    if (inputRef.current) inputRef.current.style.height = 'auto';
  }, []);

  React.useEffect(() => {
    clearText();
    clearCode();
  }, [clearCode, clearText, conversationIdentity]);

  return {
    text,
    setText,
    clearText,
    inputRef,
    replyingTo,
    setReplyingTo,
    formatBar: { open: formatBarOpen, toggle: () => setFormatBarOpen(current => !current) },
    code: {
      open: codeOpen,
      setOpen: setCodeOpen,
      language: codeLanguage,
      setLanguage: setCodeLanguage,
      title: codeTitle,
      setTitle: setCodeTitle,
      content: codeContent,
      setContent: setCodeContent,
      clear: clearCode,
    },
  };
}

export type ComposerDraft = ReturnType<typeof useComposerDraft>;
