import DragIndicatorOutlinedIcon from '@/components/icons/material/DragIndicatorOutlined';
import MoreHorizOutlinedIcon from '@/components/icons/material/MoreHorizOutlined';
import { getT } from '@/i18n';
import type { DashboardLayoutEditing } from '../hooks/useDashboardLayoutEditing';
import type { DashboardWidgetDefinition } from '../types';
import type { DashboardCopy } from '../utils/dashboardCopy';
import { getClosestSupportedWidgetSize, type WidgetSize } from '../utils/widgetGrid';
import { softTone, type ThemeMode } from './toneClasses';

/** Sizes in menu order with the number of bars of their symbol. */
const SIZE_OPTIONS: Array<{ size: WidgetSize; bars: number }> = [
  { size: 'small', bars: 1 },
  { size: 'medium', bars: 2 },
  { size: 'large', bars: 3 },
];

type WidgetSettingsProps = {
  widget: DashboardWidgetDefinition;
  /** Current width in grid columns. */
  width: number;
  theme: ThemeMode;
  locale: 'tr' | 'en';
  copy: DashboardCopy;
  canDrag: boolean;
  saving: boolean;
  menuOpen: boolean;
  onToggleMenu: () => void;
  editing: DashboardLayoutEditing;
};

/** Bar above a widget in customize mode: drag handle and settings menu. */
export function WidgetSettings({
  widget,
  width,
  theme,
  locale,
  copy,
  canDrag,
  saving,
  menuOpen,
  onToggleMenu,
  editing,
}: WidgetSettingsProps) {
  const t = getT(locale);
  const moveLabel = t('dashboardEnterprise.move', { title: widget.title });
  return (
    <div data-dashboard-widget-menu className="dashboard-widget-editor">
      <span className="min-w-0 flex-1 truncate text-xs font-semibold">{widget.title}</span>
      {canDrag ? (
        <button
          type="button"
          className="dashboard-v2-drag-handle inline-flex h-7 w-7 touch-none cursor-grab items-center justify-center rounded-md border border-blue-300 bg-blue-50 text-blue-700 shadow-sm hover:bg-blue-100 active:cursor-grabbing dark:border-blue-500/50 dark:bg-slate-900 dark:text-blue-300"
          aria-label={moveLabel}
          title={moveLabel}
        >
          <DragIndicatorOutlinedIcon className="text-[18px]" />
        </button>
      ) : null}
      <button
        type="button"
        disabled={saving}
        aria-expanded={menuOpen}
        onClick={onToggleMenu}
        className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 shadow-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
        aria-label={t('dashboardEnterprise.menu', { title: widget.title })}
      >
        <MoreHorizOutlinedIcon className="text-[18px]" />
      </button>
      {menuOpen ? (
        <SettingsMenu
          widget={widget}
          width={width}
          theme={theme}
          locale={locale}
          copy={copy}
          onSize={size => editing.setSize(widget.key, size)}
          onMove={direction => editing.move(widget.key, direction)}
          onRemove={() => editing.setVisible(widget.key, false)}
        />
      ) : null}
    </div>
  );
}

function SettingsMenu({
  widget,
  width,
  theme,
  locale,
  copy,
  onSize,
  onMove,
  onRemove,
}: Pick<WidgetSettingsProps, 'widget' | 'width' | 'theme' | 'locale' | 'copy'> & {
  onSize: (size: WidgetSize) => void;
  onMove: (direction: -1 | 1) => void;
  onRemove: () => void;
}) {
  const activeSize = getClosestSupportedWidgetSize(widget, width);
  const itemClass = `block w-full rounded-lg px-3 py-2 text-left font-semibold ${theme === 'dark' ? 'hover:bg-slate-900' : 'hover:bg-slate-50'}`;
  const removeTone = theme === 'dark' ? 'text-red-200 hover:bg-red-950/30' : 'text-red-700 hover:bg-red-50';
  return (
    <div className="absolute right-0 top-9 z-40 w-56 rounded-xl border p-2 text-xs shadow-xl de-dashboard-card">
      <div className="mb-2 flex flex-wrap gap-1">
        {SIZE_OPTIONS.filter(option => widget.supportedSizes.includes(option.size)).map(({ size, bars }) => (
          <button
            key={size}
            type="button"
            onClick={() => onSize(size)}
            className={`rounded-lg border px-2 py-1.5 font-semibold disabled:cursor-not-allowed disabled:opacity-40 ${activeSize === size ? 'border-blue-600 bg-blue-600 text-white' : softTone(theme, 'slate')}`}
          >
            <span aria-hidden="true" className="mb-1 flex h-3 gap-0.5">
              {Array.from({ length: bars }, (_, index) => (
                <i key={index} className="h-full w-3 rounded-sm bg-current opacity-30" />
              ))}
            </span>
            {getT(locale)(`dashboardEnterprise.sizes.${size}`)}
          </button>
        ))}
      </div>
      <button type="button" onClick={() => onMove(-1)} className={itemClass}>
        {copy.moveEarlier}
      </button>
      <button type="button" onClick={() => onMove(1)} className={itemClass}>
        {copy.moveLater}
      </button>
      <button
        type="button"
        onClick={onRemove}
        className={`mt-1 block w-full rounded-lg px-3 py-2 text-left font-semibold ${removeTone}`}
      >
        {copy.hideWidget}
      </button>
    </div>
  );
}
