import React from 'react';
import clsx from 'clsx';
import { WorkspaceButton } from '@/components/ui/WorkspaceUI';
import { useI18n } from '@/context/LanguageContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import type { ThemeMode } from '../types';

export function ClockworkExportMenu({
  theme,
  open,
  onOpenChange,
  ready,
  hasEntries,
  exporting,
  onExcel,
  onCsv,
}: {
  theme: ThemeMode;
  open: boolean;
  /** Must be stable. */
  onOpenChange: (open: boolean) => void;
  /** The worklogs are loaded. Until then the menu is hidden, but opens again afterwards. */
  ready: boolean;
  hasEntries: boolean;
  exporting: boolean;
  onExcel: () => void;
  onCsv: () => void;
}) {
  const workspace = getWorkspaceStyles(theme);
  const { t } = useI18n();
  const container = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    if (!open) return;
    const handlePointer = (event: MouseEvent) => {
      const target = event.target as Node | null;
      if (target && container.current?.contains(target)) return;
      onOpenChange(false);
    };
    document.addEventListener('mousedown', handlePointer);
    return () => document.removeEventListener('mousedown', handlePointer);
  }, [onOpenChange, open]);

  const choose = (download: () => void) => () => {
    onOpenChange(false);
    download();
  };
  const itemClass = clsx('block w-full px-3 py-2 text-left text-xs', workspace.hover);

  return (
    <div
      className="relative"
      ref={container}
      onKeyDown={event => {
        if (event.key !== 'Escape' || !open) return;
        onOpenChange(false);
        container.current?.querySelector('button')?.focus();
      }}
    >
      <WorkspaceButton
        theme={theme}
        aria-expanded={open && ready}
        disabled={!hasEntries || exporting || !ready}
        onClick={() => onOpenChange(!open)}
      >
        {exporting ? t('clockwork.ui.exporting') : t('clockwork.ui.export')}
      </WorkspaceButton>
      {open && ready && hasEntries ? (
        <div
          className={clsx(
            'absolute right-0 top-full z-30 mt-2 w-48 overflow-hidden rounded-md border shadow-lg',
            workspace.surfaceRaised,
          )}
        >
          <button className={itemClass} onClick={choose(onExcel)}>
            {t('clockworkWave.excelCsv')}
          </button>
          <button className={itemClass} onClick={choose(onCsv)}>
            CSV
          </button>
        </div>
      ) : null}
    </div>
  );
}
