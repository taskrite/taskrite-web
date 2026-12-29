import { useEffect } from 'react';
import type { AttachMenu } from './useAttachMenu';
import type { EmojiPicker } from './useEmojiPicker';
import type { MessageMenu } from './useMessageMenu';

type OverlayDismissalOptions = {
  messageMenu: MessageMenu;
  emojiPicker: EmojiPicker;
  attachMenu: AttachMenu;
  /** Must keep its identity. */
  onEscape: () => void;
};

const contains = (ref: React.RefObject<HTMLElement | null>, event: MouseEvent) =>
  ref.current?.contains(event.target as Node);

/** Focus, outside clicks and Escape for the message menu, the emoji picker and the composer's "+" menu. */
export function useOverlayDismissal({ messageMenu, emojiPicker, attachMenu, onEscape }: OverlayDismissalOptions) {
  const { menu, menuRef, openerRef: menuOpenerRef, close: closeMenu } = messageMenu;
  const { picker, pickerRef, openerRef: pickerOpenerRef, close: closePicker } = emojiPicker;
  const { open: attachMenuOpen, triggerRef, close: closeAttachMenu } = attachMenu;

  useEffect(() => {
    if (!picker && !menu && !attachMenuOpen) return;

    const handleMouseDown = (event: MouseEvent) => {
      if (pickerRef.current && !contains(pickerRef, event)) closePicker();
      if (menuRef.current && !contains(menuRef, event)) closeMenu();
    };

    const restoreFocus = () => {
      const pickerOpener = pickerOpenerRef.current;
      let target: HTMLElement | null = triggerRef.current;
      if (menu) target = menuOpenerRef.current;
      else if (picker && pickerOpener?.isConnected) target = pickerOpener;
      target?.focus({ preventScroll: true });
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      restoreFocus();
      closeAttachMenu();
      closePicker();
      closeMenu();
      onEscape();
    };

    document.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleMouseDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [
    attachMenuOpen,
    closeAttachMenu,
    closeMenu,
    closePicker,
    menu,
    menuOpenerRef,
    menuRef,
    onEscape,
    picker,
    pickerOpenerRef,
    pickerRef,
    triggerRef,
  ]);

  useEffect(() => {
    if (menu) menuRef.current?.querySelector('button')?.focus({ preventScroll: true });
  }, [menu, menuRef]);
  useEffect(() => {
    if (picker) pickerRef.current?.querySelector('input')?.focus({ preventScroll: true });
  }, [picker, pickerRef]);
}
