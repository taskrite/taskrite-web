import React from 'react';
import { useI18n } from '@/context/LanguageContext';

/** Shows and hides table columns. */
export function ColumnsMenu<Column extends string>({
  columns,
  isVisible,
  onToggle,
}: {
  columns: Column[];
  isVisible: (column: Column) => boolean;
  onToggle: (column: Column) => void;
}) {
  const { t } = useI18n();
  const [open, setOpen] = React.useState(false);
  const container = React.useRef<HTMLDivElement | null>(null);
  React.useEffect(() => {
    if (!open) return;
    const closeOutside = (event: MouseEvent) => {
      if (!container.current?.contains(event.target as Node)) setOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', closeOutside);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('mousedown', closeOutside);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [open]);

  return (
    <div className="cw-columns" ref={container}>
      <button
        type="button"
        className="cw-small-btn"
        aria-expanded={open}
        aria-haspopup="true"
        onClick={() => setOpen(value => !value)}
      >
        {t('clockworkRedesign.columns')}
      </button>
      {open ? (
        <div className="cw-columns-menu" role="group" aria-label={t('clockworkRedesign.columns')}>
          {columns.map(column => (
            <label key={column}>
              <input type="checkbox" checked={isVisible(column)} onChange={() => onToggle(column)} />
              {t(`clockworkRedesign.column.${column}`)}
            </label>
          ))}
        </div>
      ) : null}
    </div>
  );
}
