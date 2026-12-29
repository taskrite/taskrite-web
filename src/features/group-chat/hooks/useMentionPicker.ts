import React from 'react';
import { buildChatDisplayName } from '../utils/chatUserUtils';
import type { ChatUserSummary } from '../types';
import { mentionBeforeCaret } from './logic/textareaEditing';

const SUGGESTION_LIMIT = 8;

/** Suggestions for the "@name" being written in the composer, and which of them is highlighted. */
export function useMentionPicker(members: ChatUserSummary[]) {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState('');
  const [startIndex, setStartIndex] = React.useState(-1);
  const [activeIndex, setActiveIndex] = React.useState(0);
  const dropdownRef = React.useRef<HTMLDivElement>(null);
  const listId = React.useId();

  const suggestions = React.useMemo(() => {
    const needle = query.toLowerCase();
    return members
      .filter(
        member =>
          !needle ||
          member.username.toLowerCase().includes(needle) ||
          buildChatDisplayName(member.name, member.surname, member.username).toLowerCase().includes(needle),
      )
      .slice(0, SUGGESTION_LIMIT);
  }, [members, query]);

  const openAt = (start: number, nextQuery = '') => {
    setOpen(true);
    setStartIndex(start);
    setQuery(nextQuery);
    setActiveIndex(0);
  };
  /** Hides the list; typing on in the same mention shows it again. */
  const hide = React.useCallback(() => setOpen(false), []);
  const cancel = () => {
    setOpen(false);
    setQuery('');
    setStartIndex(-1);
  };

  /** Follows the text while the user types. */
  const update = (text: string, caret: number) => {
    const mention = mentionBeforeCaret(text, caret);
    if (mention) openAt(mention.start, mention.query);
    else hide();
  };

  /** Handles a key while suggestions are shown; the other keys do nothing then, except for typing. */
  const handleKey = (event: React.KeyboardEvent, onSelect: (member: ChatUserSummary) => void) => {
    const active = suggestions[activeIndex];
    if (event.key === 'ArrowDown') setActiveIndex(current => (current < suggestions.length - 1 ? current + 1 : 0));
    else if (event.key === 'ArrowUp') setActiveIndex(current => (current > 0 ? current - 1 : suggestions.length - 1));
    else if (event.key === 'Enter' && active) onSelect(active);
    else if (event.key === 'Escape') cancel();
    else return;
    event.preventDefault();
  };

  React.useEffect(() => {
    if (!open) return;
    const handleMouseDown = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) hide();
    };
    document.addEventListener('mousedown', handleMouseDown);
    return () => document.removeEventListener('mousedown', handleMouseDown);
  }, [hide, open]);

  return {
    open,
    /** Suggestions are on screen and take over the arrow keys, Enter and Escape. */
    visible: open && suggestions.length > 0,
    listId,
    dropdownRef,
    suggestions,
    activeIndex,
    startIndex,
    openAt,
    hide,
    cancel,
    clearQuery: () => setQuery(''),
    update,
    handleKey,
  };
}

export type MentionPicker = ReturnType<typeof useMentionPicker>;
