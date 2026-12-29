import { translate } from '@/i18n';
import { BellIcon, BellOffIcon } from '../../ChatIcons';

/** Mutes or unmutes the conversation; the icon shows what the click will do. */
export function MuteToggle({ muted, locale, onToggle }: { muted: boolean; locale: string; onToggle: () => void }) {
  const Icon = muted ? BellIcon : BellOffIcon;
  return (
    <button type="button" className="chat-details-mute" aria-pressed={muted} onClick={onToggle}>
      <Icon width="16" height="16" aria-hidden="true" />
      {translate(locale, muted ? 'chatNavigation.unmute' : 'chatNavigation.mute')}
    </button>
  );
}
