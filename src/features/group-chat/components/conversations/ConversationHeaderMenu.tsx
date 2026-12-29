import type React from 'react';
import clsx from 'clsx';
import { translate } from '@/i18n';
import type { ChatGroup } from '../../types';
import { BellIcon, BellOffIcon } from '../ChatIcons';
import type { ChatHeaderCopy } from './ChatConversationHeader';

type Props = {
  group: ChatGroup;
  locale: string;
  headerCopy: ChatHeaderCopy;
  pinBusy: boolean;
  onClose: () => void;
  onTogglePin: () => void;
  onToggleMute?: () => void;
  onOpenDetails: () => void;
  onToggleConnections: () => void;
};

const menuIconProps = {
  className: 'h-4 w-4',
  fill: 'none',
  viewBox: '0 0 24 24',
  stroke: 'currentColor',
  strokeWidth: '1.8',
};

function MenuButton({ className, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={clsx(
        'flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-semibold transition hover:bg-blue-50 dark:hover:bg-slate-900',
        className,
      )}
      {...props}
    />
  );
}

/** The overflow menu of the conversation header; every choice closes it first. */
export function ConversationHeaderMenu({
  group,
  locale,
  headerCopy,
  pinBusy,
  onClose,
  onTogglePin,
  onToggleMute,
  onOpenDetails,
  onToggleConnections,
}: Props) {
  const choose = (action: () => void) => () => {
    onClose();
    action();
  };
  const MuteIcon = group.isMuted ? BellIcon : BellOffIcon;
  return (
    <div className="absolute right-0 top-full z-40 mt-2 w-56 overflow-hidden rounded-xl border p-1 text-sm shadow-xl border-blue-100 bg-white text-slate-700 shadow-slate-900/10 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:shadow-black/30">
      <MenuButton
        onClick={choose(onTogglePin)}
        disabled={pinBusy}
        className="disabled:cursor-not-allowed disabled:opacity-50"
      >
        <svg {...menuIconProps} fill={group.isPinned ? 'currentColor' : 'none'}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M8 3h8l-1 7 4 4v1H5v-1l4-4-1-7zM9 15l3 6 3-6" />
        </svg>
        {group.isPinned ? headerCopy.unpin : headerCopy.pin}
      </MenuButton>
      {onToggleMute && (
        <MenuButton onClick={choose(onToggleMute)} aria-pressed={Boolean(group.isMuted)}>
          <MuteIcon className="h-4 w-4" aria-hidden="true" />
          {translate(locale, group.isMuted ? 'chatNavigation.unmute' : 'chatNavigation.mute')}
        </MenuButton>
      )}
      <MenuButton onClick={choose(onOpenDetails)}>
        <svg {...menuIconProps}>
          <circle cx="12" cy="12" r="10" />
          <path strokeLinecap="round" d="M12 16v-4m0-4h.01" />
        </svg>
        {headerCopy.details}
      </MenuButton>
      <MenuButton onClick={choose(onToggleConnections)}>
        <svg {...menuIconProps}>
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M13.828 10.172a4 4 0 010 5.656l-1.414 1.414a4 4 0 01-5.656-5.656l1.414-1.414m3-3a4 4 0 015.656 0l1.414 1.414a4 4 0 01-5.656 5.656l-1.414-1.414"
          />
        </svg>
        {headerCopy.contextHint}
      </MenuButton>
    </div>
  );
}
