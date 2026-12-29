import type React from 'react';
import { translate } from '@/i18n';
import type { ParsedEmbedMessage } from '../../../types';
import { isAllowedGifUrl } from '../../../utils/composer/gifSearch';

type GifEmbedProps = {
  gif: Extract<ParsedEmbedMessage, { type: 'gif' }>['gif'];
  locale: string;
};

/** Hides a GIF that could not be loaded and keeps a little room, so the message does not collapse. */
function hideBrokenImage(event: React.SyntheticEvent<HTMLImageElement>) {
  const image = event.currentTarget;
  image.style.display = 'none';
  image.parentElement?.classList.add('min-h-[84px]');
}

export function GifEmbed({ gif, locale }: GifEmbedProps) {
  if (!isAllowedGifUrl(gif.mediaUrl)) {
    return (
      <div className="my-2 rounded-md border px-3 py-2 text-sm border-tr-border bg-tr-surface-muted text-tr-text-tertiary">
        {translate(locale, 'ui.messageEmbeds.unsupportedGifSource')}
      </div>
    );
  }

  return (
    <div className="my-2 w-full max-w-[30rem] overflow-hidden rounded-md">
      <img
        src={gif.mediaUrl}
        alt={gif.alt || 'GIF'}
        loading="lazy"
        className="max-h-[320px] w-full object-cover bg-slate-100 dark:bg-slate-900"
        style={{ aspectRatio: gif.width && gif.height ? `${gif.width} / ${gif.height}` : '16 / 9' }}
        onError={hideBrokenImage}
      />
    </div>
  );
}
