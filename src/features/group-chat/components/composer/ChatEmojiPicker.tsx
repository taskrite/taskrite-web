import React from 'react';
import clsx from 'clsx';
import { translate } from '@/i18n';
import type { EmojiCategory, EmojiItem } from '../../utils/composer/emojiCatalog';

/** Emoji search + category grid used for both the composer and message reactions. */
export const ChatEmojiPicker = React.forwardRef(function ChatEmojiPicker(
  {
    mode,
    style,
    locale,
    search,
    categories,
    activeCategory,
    items,
    onSearchChange,
    onCategoryChange,
    onSelect,
  }: {
    mode: 'composer' | 'reaction';
    style: React.CSSProperties;
    locale: string;
    search: string;
    categories: EmojiCategory[];
    activeCategory: string;
    items: EmojiItem[];
    onSearchChange: (value: string) => void;
    onCategoryChange: (key: string) => void;
    onSelect: (emoji: string) => void;
  },
  pickerRef: React.Ref<HTMLDivElement>,
) {
  return (
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions -- only stops clicks inside the picker from reaching the outside-click handler; it performs no action.
    <div
      ref={pickerRef}
      className="fixed z-[220] flex flex-col overflow-hidden rounded-md border shadow-sm border-tr-border bg-tr-surface text-tr-text-primary"
      style={style}
      role="dialog"
      aria-label={
        mode === 'reaction'
          ? translate(locale, 'ui.groupChatPage.reactionEmojiPicker')
          : translate(locale, 'ui.groupChatPage.composerEmojiPicker')
      }
      onClick={event => event.stopPropagation()}
    >
      <div className="border-b p-2.5 border-tr-border">
        <label className="sr-only" htmlFor="taskrite-emoji-search">
          {translate(locale, 'ui.groupChatPage.searchEmoji')}
        </label>
        <div className="flex items-center gap-2 rounded-md border px-2.5 py-1.5 border-tr-border bg-tr-surface-muted">
          <svg
            className="h-3.5 w-3.5 flex-shrink-0 opacity-60"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth="2"
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35M11 18a7 7 0 100-14 7 7 0 000 14z" />
          </svg>
          <input
            id="taskrite-emoji-search"
            value={search}
            onChange={event => onSearchChange(event.target.value)}
            className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-slate-500"
            placeholder={translate(locale, 'ui.groupChatPage.searchEmoji')}
            autoFocus
          />
        </div>
      </div>
      <div className="grid grid-cols-10 gap-1 border-b p-1.5 border-tr-border">
        {categories.map(category => (
          <button
            key={category.key}
            type="button"
            onClick={() => {
              onCategoryChange(category.key);
              onSearchChange('');
            }}
            className={clsx(
              'flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-md text-base transition',
              activeCategory === category.key && !search ? 'bg-tr-surface-hover' : 'hover:bg-tr-surface-hover',
            )}
            title={category.label}
            aria-label={category.label}
          >
            {category.icon}
          </button>
        ))}
      </div>
      <div className="min-h-[180px] flex-1 overflow-y-auto p-2">
        {items.length > 0 ? (
          <div
            className="grid grid-cols-8 gap-1"
            role="grid"
            aria-label={translate(locale, 'ui.groupChatPage.emojiResults')}
          >
            {items.map(item => (
              <button
                key={`${item.emoji}-${item.name}`}
                type="button"
                onClick={() => onSelect(item.emoji)}
                className="flex h-8 w-8 items-center justify-center rounded-md text-xl transition hover:bg-tr-surface-hover"
                title={item.name}
                aria-label={item.name}
              >
                {item.emoji}
              </button>
            ))}
          </div>
        ) : (
          <div className="flex h-36 items-center justify-center rounded-md border text-center text-sm border-tr-border text-slate-500">
            {translate(locale, 'ui.groupChatPage.noEmojiFound')}
          </div>
        )}
      </div>
    </div>
  );
});
