import React from 'react';
import type { Locale } from '@/i18n';
import { formatLastMessagePreview, parseEmbedMessage } from '../../utils/messages/messageFormatting';

const MAX_LINES = 3;
const BULLET = /^\s*[-*]\s+/;
const NUMBER = /^\s*\d+\.\s+/;

const LinesAsItems = ({ lines, marker }: { lines: string[]; marker: RegExp }) =>
  lines.map((line, index) => (
    <li key={`${line}-${index}`} className="truncate">
      {line.replace(marker, '')}
    </li>
  ));

/** The first lines of the message a reply answers; a list stays a list. */
export const ReplyExcerpt: React.FC<{ text: string; locale: Locale }> = ({ text, locale }) => {
  if (parseEmbedMessage(text)) return <span>{formatLastMessagePreview(text, locale)}</span>;

  const lines = text
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(Boolean)
    .slice(0, MAX_LINES);
  const isListOf = (marker: RegExp) => lines.length > 0 && lines.every(line => marker.test(line));

  if (isListOf(BULLET))
    return (
      <ul className="mt-1 list-disc space-y-0.5 pl-4">
        <LinesAsItems lines={lines} marker={BULLET} />
      </ul>
    );
  if (isListOf(NUMBER))
    return (
      <ol className="mt-1 list-decimal space-y-0.5 pl-4">
        <LinesAsItems lines={lines} marker={NUMBER} />
      </ol>
    );
  return <span className="line-clamp-2 break-words">{lines.join(' ') || text}</span>;
};
