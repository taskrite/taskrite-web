import React from 'react';
import { useI18n } from '@/context/LanguageContext';
import { translate } from '@/i18n';
import type { ComposerFormat } from '../../hooks/useComposerEditing';
import { StrokeIcon } from './StrokeIcon';

const drawnIcon = (d: string) => <StrokeIcon className="h-4 w-4" strokeWidth="1.9" d={d} hidden />;

const FORMATS: Array<{ key: ComposerFormat; icon: React.ReactNode }> = [
  { key: 'bold', icon: <b>B</b> },
  { key: 'italic', icon: <i className="font-serif">I</i> },
  { key: 'strike', icon: <s>S</s> },
  { key: 'code', icon: <span className="text-[12px] font-semibold">{'</>'}</span> },
  { key: 'bullet', icon: drawnIcon('M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01') },
  { key: 'numbered', icon: drawnIcon('M10 6h10M10 12h10M10 18h10M4 6h1v4M4 10h2M4 14h2l-2 4h2') },
  {
    key: 'link',
    icon: drawnIcon(
      'M10 14a4 4 0 005.66 0l3-3a4 4 0 00-5.66-5.66l-1 1M14 10a4 4 0 00-5.66 0l-3 3a4 4 0 005.66 5.66l1-1',
    ),
  },
];

/** The composer's format bar (Aa), in the design's order. */
export const ComposerFormatBar: React.FC<{ onFormat: (format: ComposerFormat) => void }> = ({ onFormat }) => {
  const { locale } = useI18n();
  return (
    <div className="chat-format-bar" role="toolbar" aria-label={translate(locale, 'chatComposer.format')}>
      {FORMATS.map(({ key, icon }) => (
        <button
          key={key}
          type="button"
          // Keeps the selection in the text area, which the format applies to.
          onMouseDown={event => event.preventDefault()}
          onClick={() => onFormat(key)}
          title={translate(locale, `chatComposer.${key}`)}
          aria-label={translate(locale, `chatComposer.${key}`)}
        >
          {icon}
        </button>
      ))}
    </div>
  );
};
