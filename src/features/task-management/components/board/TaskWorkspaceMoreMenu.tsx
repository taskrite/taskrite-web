import React from 'react';
import { localeFor, translate, translateFor } from '@/i18n';
import {
  getDefaultTaskCardDisplaySettings,
  TASK_CARD_METADATA_KEYS,
  TASK_CARD_METADATA_LABELS,
} from '../../utils/board/boardDisplayPreferences';
import type { TaskBoardDensity, TaskCardDisplaySettings, TaskCardMetadataKey } from '../../types';

type Props = {
  locale: string;
  label: string;
  exportLabel: string;
  exportDisabled: boolean;
  onExport: () => void;
  /** Card density and fields belong to the board only; leave out in the list and timeline. */
  boardDisplay?: {
    density: TaskBoardDensity;
    setDensity: (density: TaskBoardDensity) => void;
    cardDisplaySettings: TaskCardDisplaySettings;
    setCardDisplaySettings: React.Dispatch<React.SetStateAction<TaskCardDisplaySettings>>;
  };
};

/** One "more" menu for the rare page actions (export, board display), so they stay off the main toolbar. */
export default function TaskWorkspaceMoreMenu({
  locale,
  label,
  exportLabel,
  exportDisabled,
  onExport,
  boardDisplay,
}: Props) {
  const [open, setOpen] = React.useState(false);
  const rootRef = React.useRef<HTMLDivElement>(null);
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const menuId = React.useId();
  const isTurkish = locale.toLowerCase().startsWith('tr');

  React.useEffect(() => {
    if (!open) return;
    const onPointer = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onPointer);
    return () => document.removeEventListener('mousedown', onPointer);
  }, [open]);

  return (
    <div
      ref={rootRef}
      className="task-more-menu relative"
      onKeyDown={event => {
        if (event.key !== 'Escape' || !open) return;
        event.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }}
    >
      <button
        ref={triggerRef}
        type="button"
        className="task-quiet-button task-more-trigger"
        aria-label={label}
        title={label}
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen(value => !value)}
      >
        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
          <circle cx="5" cy="12" r="1.8" />
          <circle cx="12" cy="12" r="1.8" />
          <circle cx="19" cy="12" r="1.8" />
        </svg>
      </button>
      {open && (
        <div id={menuId} className="task-more-popover" role="group" aria-label={label}>
          <button
            type="button"
            className="task-more-item"
            disabled={exportDisabled}
            onClick={() => {
              setOpen(false);
              onExport();
            }}
          >
            <svg
              aria-hidden="true"
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="M4 16v1a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3v-1" />
              <path d="m8 12 4 4 4-4" />
              <path d="M12 16V4" />
            </svg>
            {exportLabel}
          </button>
          {boardDisplay && (
            <section className="task-more-section" aria-label={translate(locale, 'taskWorkspace.boardDisplay')}>
              <p className="task-more-heading">{translate(locale, 'taskWorkspace.boardDisplay')}</p>
              <div className="task-more-segment" role="group" aria-label={translate(locale, 'taskWorkspace.cardsOnly')}>
                {(['compact', 'comfortable'] as TaskBoardDensity[]).map(mode => (
                  <button
                    key={mode}
                    type="button"
                    aria-pressed={boardDisplay.density === mode}
                    onClick={() => boardDisplay.setDensity(mode)}
                  >
                    {translate(locale, `taskWorkspace.${mode}`)}
                  </button>
                ))}
              </div>
              <p className="task-more-subheading">{translateFor(isTurkish, 'ui.taskBoardWorkspace.showCards')}</p>
              <div className="task-more-checks">
                {TASK_CARD_METADATA_KEYS.map((key: TaskCardMetadataKey) => (
                  <label key={key}>
                    <span>{TASK_CARD_METADATA_LABELS[key][localeFor(isTurkish)]}</span>
                    <input
                      type="checkbox"
                      checked={boardDisplay.cardDisplaySettings[key]}
                      onChange={event =>
                        boardDisplay.setCardDisplaySettings(current => ({ ...current, [key]: event.target.checked }))
                      }
                    />
                  </label>
                ))}
              </div>
              <button
                type="button"
                className="task-more-reset"
                onClick={() =>
                  boardDisplay.setCardDisplaySettings(getDefaultTaskCardDisplaySettings(boardDisplay.density))
                }
              >
                {translate(locale, 'taskWorkspace.reset')}
              </button>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
