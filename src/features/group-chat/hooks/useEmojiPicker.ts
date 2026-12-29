import React from 'react';
import { CHAT_EMOJI_CATEGORIES } from '../utils/composer/emojiCatalog';
import { emojiPickerPosition, pointRect, type Point } from './logic/overlayPosition';

const RECENT_STORAGE_KEY = 'taskrite-chat-recent-emojis';
const RECENT_LIMIT = 16;
const VISIBLE_LIMIT = 96;

type OpenPicker = {
  mode: 'composer' | 'reaction';
  /** The message a picked emoji reacts to. */
  messageId: string | null;
  anchor: DOMRect | null;
};

function readRecentEmojis(): string[] {
  try {
    return JSON.parse(window.localStorage.getItem(RECENT_STORAGE_KEY) || '[]').slice(0, RECENT_LIMIT);
  } catch {
    return [];
  }
}

function anchorRect(anchor?: HTMLElement | Point): DOMRect | null {
  if (!anchor) return null;
  return 'getBoundingClientRect' in anchor ? anchor.getBoundingClientRect() : pointRect(anchor);
}

/** The emoji picker, shared by the composer and message reactions. */
export function useEmojiPicker() {
  const [picker, setPicker] = React.useState<OpenPicker | null>(null);
  const [search, setSearch] = React.useState('');
  const [category, setCategory] = React.useState('smileys');
  const [recent, setRecent] = React.useState<string[]>(readRecentEmojis);
  const pickerRef = React.useRef<HTMLDivElement>(null);
  /** Gets the focus back when the picker closes. */
  const openerRef = React.useRef<HTMLElement | null>(null);

  const categories = React.useMemo(() => {
    const known = CHAT_EMOJI_CATEGORIES.flatMap(entry => entry.items);
    const recentItems = recent.map(
      emoji => known.find(item => item.emoji === emoji) ?? { emoji, name: 'recent emoji', keywords: 'recent' },
    );
    return CHAT_EMOJI_CATEGORIES.map(entry => (entry.key === 'recent' ? { ...entry, items: recentItems } : entry));
  }, [recent]);
  const items = React.useMemo(() => {
    const query = search.trim().toLowerCase();
    const source = query
      ? categories.flatMap(entry => entry.items)
      : (categories.find(entry => entry.key === category)?.items ?? []);
    return source
      .filter((item, index, list) => list.findIndex(candidate => candidate.emoji === item.emoji) === index)
      .filter(item => !query || `${item.name} ${item.keywords}`.toLowerCase().includes(query))
      .slice(0, VISIBLE_LIMIT);
  }, [category, categories, search]);

  const openForComposer = (anchor: HTMLElement) => {
    openerRef.current = anchor;
    setSearch('');
    setPicker({ mode: 'composer', messageId: null, anchor: anchor.getBoundingClientRect() });
  };
  /** Opens the picker for a reaction, or closes it when it is already open for that message. */
  const toggleForReaction = (
    messageId: string,
    anchor: HTMLElement | Point | undefined,
    opener: HTMLElement | null,
  ) => {
    openerRef.current = opener;
    setSearch('');
    setPicker(current =>
      current?.mode === 'reaction' && current.messageId === messageId
        ? null
        : { mode: 'reaction', messageId, anchor: anchorRect(anchor) },
    );
  };
  const close = React.useCallback(() => setPicker(null), []);

  const remember = (emoji: string) =>
    setRecent(current => {
      const next = [emoji, ...current.filter(item => item !== emoji)].slice(0, RECENT_LIMIT);
      try {
        window.localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Without storage the recent list lasts until the page is left.
      }
      return next;
    });

  return {
    picker,
    pickerRef,
    openerRef,
    position: picker && emojiPickerPosition(picker.anchor),
    search,
    setSearch,
    category,
    setCategory,
    categories,
    items,
    openForComposer,
    toggleForReaction,
    close,
    remember,
  };
}

export type EmojiPicker = ReturnType<typeof useEmojiPicker>;
