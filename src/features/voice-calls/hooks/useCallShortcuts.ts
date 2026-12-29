import { useEffect } from 'react';
import type { GroupVoiceCallManager } from '../utils/webrtc/GroupVoiceCallManager';

const isTyping = (target: HTMLElement | null) =>
  Boolean(target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)));

/** M / V / H while the call page is open: microphone, camera and hand. Never while typing. */
export function useCallShortcuts(manager: GroupVoiceCallManager | null, room: object | null | undefined) {
  useEffect(() => {
    if (!manager || !room) return;
    const actions = new Map([
      ['m', () => manager.toggleMute()],
      ['v', () => void manager.toggleCamera()],
      ['h', () => manager.toggleHand()],
    ]);
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
      if (isTyping(event.target as HTMLElement | null)) return;
      const action = actions.get(event.key.toLowerCase());
      if (!action) return;
      event.preventDefault();
      action();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [manager, room]);
}
