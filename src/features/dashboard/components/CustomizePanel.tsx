import CloseOutlinedIcon from '@/components/icons/material/CloseOutlined';
import { getT } from '@/i18n';
import type { DashboardRole } from '../utils/dashboardRole';

export type PanelWidget = { key: string; title: string; description?: string; visible: boolean; width: number };

const PANEL_WIDTHS = [4, 6, 8, 12];

function closestPanelWidth(width: number) {
  return PANEL_WIDTHS.reduce((best, option) => (Math.abs(option - width) < Math.abs(best - width) ? option : best));
}

function formatList(items: string[], locale: 'tr' | 'en') {
  try {
    const language = locale === 'tr' ? 'tr-TR' : 'en-US';
    return new Intl.ListFormat(language, { style: 'long', type: 'conjunction' }).format(items);
  } catch {
    // Older browsers have no Intl.ListFormat.
    return items.join(', ');
  }
}

type CustomizePanelProps = {
  widgets: PanelWidget[];
  /** Titles of the widgets that this role does not get. */
  lockedTitles: string[];
  userRole: DashboardRole;
  locale: 'tr' | 'en';
  disabled?: boolean;
  onToggle: (key: string, visible: boolean) => void;
  onWidth: (key: string, width: number) => void;
  onClose: () => void;
};

/** Side panel for customize mode: show or hide each widget and pick its width. Reordering stays on the grid. */
export function CustomizePanel({
  widgets,
  lockedTitles,
  userRole,
  locale,
  disabled,
  onToggle,
  onWidth,
  onClose,
}: CustomizePanelProps) {
  const t = (key: string, params?: Record<string, string | number>) =>
    getT(locale)(`dashboardEnterprise.panel.${key}`, params);
  return (
    <aside className="de-customize-panel" aria-label={t('title')}>
      <header>
        <div>
          <h2>{t('title')}</h2>
          <p>{t('hint')}</p>
        </div>
        <button type="button" onClick={onClose} aria-label={t('close')} title={t('close')}>
          <CloseOutlinedIcon />
        </button>
      </header>
      <ul>
        {widgets.map(widget => {
          const activeWidth = closestPanelWidth(widget.width);
          return (
            <li key={widget.key} data-visible={widget.visible}>
              <label className="de-switch-row">
                <span>
                  <strong>{widget.title}</strong>
                  {widget.description && <small>{widget.description}</small>}
                </span>
                <input
                  type="checkbox"
                  role="switch"
                  checked={widget.visible}
                  disabled={disabled}
                  aria-label={t('show', { title: widget.title })}
                  onChange={event => onToggle(widget.key, event.target.checked)}
                />
                <i aria-hidden="true" className="de-switch" />
              </label>
              {widget.visible && (
                <div className="de-width-row">
                  <span>{t('width')}</span>
                  <div
                    role="radiogroup"
                    aria-label={t('widthOf', { title: widget.title })}
                    className="de-width-segment"
                  >
                    {PANEL_WIDTHS.map(width => (
                      <button
                        key={width}
                        type="button"
                        role="radio"
                        aria-checked={activeWidth === width}
                        disabled={disabled}
                        onClick={() => onWidth(widget.key, width)}
                      >
                        {t(`widths.${width}`)}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <footer className="de-panel-note">
        <strong>{t('locked', { role: getT(locale)(`dashboardEnterprise.role.${userRole}`) })}</strong>
        <span>
          {lockedTitles.length ? t('lockedList', { list: formatList(lockedTitles, locale) }) : t('allVisible')}
        </span>
      </footer>
    </aside>
  );
}
