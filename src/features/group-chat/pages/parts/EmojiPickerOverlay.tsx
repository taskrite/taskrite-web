import React from 'react';
import { createPortal } from 'react-dom';
import { useI18n } from '@/context/LanguageContext';
import { ChatEmojiPicker } from '../../components/composer/ChatEmojiPicker';
import type { EmojiPicker } from '../../hooks/useEmojiPicker';

type EmojiPickerOverlayProps = { emojiPicker: EmojiPicker; onSelect: (emoji: string) => void };

/** The open emoji picker. It is drawn at the end of the page, so no scrolling area can cut it off. */
export const EmojiPickerOverlay: React.FC<EmojiPickerOverlayProps> = ({ emojiPicker, onSelect }) => {
  const { locale } = useI18n();
  const { picker, position } = emojiPicker;
  if (!picker || !position) return null;
  return createPortal(
    <ChatEmojiPicker
      ref={emojiPicker.pickerRef}
      mode={picker.mode}
      style={position}
      locale={locale}
      search={emojiPicker.search}
      categories={emojiPicker.categories}
      activeCategory={emojiPicker.category}
      items={emojiPicker.items}
      onSearchChange={emojiPicker.setSearch}
      onCategoryChange={emojiPicker.setCategory}
      onSelect={onSelect}
    />,
    document.body,
  );
};
