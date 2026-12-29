import { translate } from '@/i18n';
import React from 'react';

/**
 * Jira-style inline create at the bottom of a board column: type a title, press Enter, keep
 * typing the next one. Escape or an empty blur closes it. Details are edited afterwards.
 */
export function ColumnQuickCreate({
  columnLabel,
  locale,
  onCreate,
}: {
  columnLabel: string;
  locale: string;
  onCreate: (title: string) => Promise<boolean>;
}) {
  const tr = locale.startsWith('tr');
  const [open, setOpen] = React.useState(false);
  const [title, setTitle] = React.useState('');
  const [saving, setSaving] = React.useState(false);
  const inputRef = React.useRef<HTMLInputElement>(null);
  React.useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  const submit = async () => {
    const value = title.trim();
    if (!value || saving) return;
    setSaving(true);
    try {
      if (await onCreate(value)) setTitle('');
    } finally {
      setSaving(false);
      inputRef.current?.focus();
    }
  };

  if (!open) {
    return (
      <button type="button" className="task-column-quick-create-trigger" onClick={() => setOpen(true)}>
        <span aria-hidden="true">+</span> {translate(locale, 'ui.columnQuickCreate.createTask')}
      </button>
    );
  }
  return (
    <form
      className="task-column-quick-create"
      onSubmit={event => {
        event.preventDefault();
        void submit();
      }}
    >
      <input
        ref={inputRef}
        value={title}
        maxLength={200}
        disabled={saving}
        aria-busy={saving}
        aria-label={tr ? `${columnLabel} kolonuna görev başlığı` : `New task title in ${columnLabel}`}
        placeholder={translate(locale, 'ui.columnQuickCreate.whatNeedsDone')}
        onChange={event => setTitle(event.target.value)}
        onKeyDown={event => {
          if (event.key === 'Escape') {
            event.stopPropagation();
            setTitle('');
            setOpen(false);
          }
        }}
        onBlur={() => {
          if (!title.trim() && !saving) setOpen(false);
        }}
      />
      <span className="task-column-quick-create-hint">
        {translate(locale, 'ui.columnQuickCreate.enterCreateEscClose')}
      </span>
    </form>
  );
}
