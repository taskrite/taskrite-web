import React from 'react';
import clsx from 'clsx';
import DatePicker from '@/components/ui/DatePicker';
import { useI18n } from '@/context/LanguageContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { getDatePickerFormat, getDatePickerLocale } from '@/lib/format/localeFormatting';
import { useDatedSprints } from '../hooks/useDatedSprints';
import type { FormatDate, ThemeMode, WorkPeriod } from '../types';
import {
  currentSprint,
  detectMode,
  monthPeriod,
  samePeriod,
  sprintProgress,
  weekNumberOf,
  weekPeriod,
  type ClockworkPeriodMode,
  type DatedSprint,
} from '../utils/periodMode';
import { MenuArrowIcon } from './ClockworkIcons';
import { PeriodNav } from './PeriodNav';

const SHORT_DATE: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' };

const SHIFT_LABELS: Partial<Record<ClockworkPeriodMode, { previous: string; next: string }>> = {
  week: { previous: 'clockworkRedesign.previousWeek', next: 'clockworkRedesign.nextWeek' },
  month: { previous: 'clockworkRedesign.previousMonth', next: 'clockworkRedesign.nextMonth' },
};
const SPRINT_SHIFT_LABELS = { previous: 'clockworkRedesign.previousSprint', next: 'clockworkRedesign.nextSprint' };

/** Chooses the dates by week, sprint, month or freely. `hidden` keeps the choice while timesheets show their week. */
export function PeriodPicker({
  theme,
  locale,
  productId,
  startDate,
  endDate,
  hidden,
  formatDate,
  onRange,
}: {
  theme: ThemeMode;
  locale: string;
  productId?: number | null;
  startDate: Date;
  endDate: Date;
  hidden: boolean;
  formatDate: FormatDate;
  onRange: (start: Date, end: Date) => void;
}) {
  const { t } = useI18n();
  const [mode, setMode] = React.useState<ClockworkPeriodMode>(() =>
    detectMode({ start: startDate, end: endDate }, locale),
  );
  const [sprintId, setSprintId] = React.useState<number | null>(null);
  const [menuOpen, setMenuOpen] = React.useState(false);
  const menuRef = React.useRef<HTMLDivElement | null>(null);
  const { sprints, failed: sprintsFailed } = useDatedSprints(productId, !hidden);
  const selectedSprint = sprints.find(item => item.id === sprintId) ?? null;

  // Dates changed elsewhere (reset, URL, arrows): follow them, except a custom range the person is editing
  // and dates that still match the chosen sprint.
  React.useEffect(() => {
    if (mode === 'custom') return;
    const period = { start: startDate, end: endDate };
    if (mode === 'sprint' && (!selectedSprint || samePeriod(selectedSprint, period))) return;
    setMode(detectMode(period, locale));
  }, [endDate, locale, startDate]); // eslint-disable-line react-hooks/exhaustive-deps

  React.useEffect(() => {
    if (!menuOpen) return;
    const close = (event: MouseEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setMenuOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [menuOpen]);

  const progress = React.useMemo(() => selectedSprint && sprintProgress(selectedSprint, new Date()), [selectedSprint]);

  if (hidden) return null;

  const showPeriod = ({ start, end }: WorkPeriod) => onRange(start, end);
  const pickSprint = (sprint: DatedSprint) => {
    setSprintId(sprint.id);
    setMode('sprint');
    setMenuOpen(false);
    showPeriod(sprint);
  };
  const chooseMode = (next: ClockworkPeriodMode) => {
    setMenuOpen(false);
    const today = new Date();
    if (next === 'week') showPeriod(weekPeriod(today, locale));
    if (next === 'month') showPeriod(monthPeriod(today));
    if (next === 'sprint') {
      const sprint = currentSprint(sprints, today);
      if (sprint) {
        pickSprint(sprint);
        return;
      }
      setMenuOpen(true);
    }
    setMode(next);
  };
  const shift = (direction: -1 | 1) => {
    if (mode === 'week') showPeriod(weekPeriod(startDate, locale, direction));
    else if (mode === 'month') showPeriod(monthPeriod(startDate, direction));
    else if (selectedSprint) {
      // Sprints are newest first, so "previous" is the next item in the list.
      const neighbour = sprints[sprints.indexOf(selectedSprint) - direction];
      if (neighbour) pickSprint(neighbour);
    }
  };

  const modes: Array<{ id: ClockworkPeriodMode; label: string }> = [
    { id: 'week', label: t('clockworkRedesign.week') },
    { id: 'sprint', label: t('clockworkRedesign.sprint') },
    { id: 'month', label: t('clockworkRedesign.month') },
    { id: 'custom', label: t('clockworkWave.customRange') },
  ];
  const shortDate = (date: Date) => formatDate(date, SHORT_DATE);

  return (
    <>
      <div role="group" aria-label={t('clockworkRedesign.periodType')} className="cw-segmented">
        {modes.map(item => (
          <button key={item.id} type="button" aria-pressed={mode === item.id} onClick={() => chooseMode(item.id)}>
            {item.label}
          </button>
        ))}
      </div>

      {mode === 'custom' ? (
        <CustomRange theme={theme} locale={locale} startDate={startDate} endDate={endDate} onRange={onRange} />
      ) : (
        <div className="cw-period" ref={menuRef}>
          <PeriodNav
            disabled={mode === 'sprint' && !selectedSprint}
            labels={SHIFT_LABELS[mode] ?? SPRINT_SHIFT_LABELS}
            onShift={shift}
          >
            {mode === 'sprint' ? (
              <button
                type="button"
                className="cw-period-label"
                aria-haspopup="listbox"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen(value => !value)}
              >
                <strong>{selectedSprint ? selectedSprint.name : t('clockworkRedesign.chooseSprint')}</strong>
                {selectedSprint ? (
                  <span>{`${shortDate(selectedSprint.start)} – ${shortDate(selectedSprint.end)}`}</span>
                ) : null}
                <MenuArrowIcon />
              </button>
            ) : (
              <span className="cw-period-label" aria-live="polite">
                <strong>
                  {mode === 'month'
                    ? formatDate(startDate, { month: 'long', year: 'numeric' })
                    : `${shortDate(startDate)} – ${formatDate(endDate, { ...SHORT_DATE, year: 'numeric' })}`}
                </strong>
                {mode === 'week' ? (
                  <span>{t('clockworkRedesign.weekNumber', { week: weekNumberOf(startDate) })}</span>
                ) : null}
              </span>
            )}
          </PeriodNav>
          {menuOpen ? (
            <SprintMenu
              sprints={sprints}
              failed={sprintsFailed}
              selectedId={sprintId}
              shortDate={shortDate}
              onPick={pickSprint}
              onClose={() => setMenuOpen(false)}
            />
          ) : null}
        </div>
      )}

      {mode === 'sprint' && progress ? (
        <span className="cw-sprint-progress">
          <span aria-hidden="true" className="cw-progress">
            <span
              style={{ width: `${(progress.elapsed / progress.total) * 100}%` }}
              data-done={progress.done || undefined}
            />
          </span>
          {progress.done
            ? t('clockworkRedesign.sprintDone', { days: progress.total })
            : t('clockworkRedesign.sprintDay', {
                day: progress.elapsed,
                total: progress.total,
                left: progress.total - progress.elapsed,
              })}
        </span>
      ) : null}
    </>
  );
}

function CustomRange({
  theme,
  locale,
  startDate,
  endDate,
  onRange,
}: {
  theme: ThemeMode;
  locale: string;
  startDate: Date;
  endDate: Date;
  onRange: (start: Date, end: Date) => void;
}) {
  const { t } = useI18n();
  const shared = {
    showLeadingIcon: false,
    locale: getDatePickerLocale(locale),
    dateFormat: getDatePickerFormat(locale),
    className: clsx('cw-date-input rounded-md border outline-none', getWorkspaceStyles(theme).input),
  };
  return (
    <div className="cw-date-range">
      <DatePicker
        {...shared}
        aria-label={t('clockworkWave.startDate')}
        selected={startDate}
        onChange={(date: Date | null) => date && onRange(date, endDate)}
      />
      <span aria-hidden="true">–</span>
      <DatePicker
        {...shared}
        aria-label={t('clockworkWave.endDate')}
        selected={endDate}
        onChange={(date: Date | null) => date && onRange(startDate, date)}
      />
    </div>
  );
}

function SprintMenu({
  sprints,
  failed,
  selectedId,
  shortDate,
  onPick,
  onClose,
}: {
  sprints: DatedSprint[];
  failed: boolean;
  selectedId: number | null;
  shortDate: (date: Date) => string;
  onPick: (sprint: DatedSprint) => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  return (
    <div
      role="listbox"
      tabIndex={-1}
      aria-label={t('clockworkRedesign.sprints')}
      className="cw-menu cw-sprint-menu"
      onKeyDown={event => {
        if (event.key === 'Escape') onClose();
      }}
    >
      <p className="cw-menu-heading">{t('clockworkRedesign.sprints')}</p>
      {sprints.length === 0 ? (
        <p className="cw-menu-empty">
          {failed ? t('clockworkRedesign.sprintsFailed') : t('clockworkRedesign.noSprints')}
        </p>
      ) : null}
      {sprints.map(sprint => (
        <button
          key={sprint.id}
          type="button"
          role="option"
          aria-selected={sprint.id === selectedId}
          onClick={() => onPick(sprint)}
        >
          <span className="cw-menu-main">
            <strong>{sprint.name}</strong>
            <span>
              {shortDate(sprint.start)} – {shortDate(sprint.end)}
            </span>
          </span>
          <span className="cw-badge" data-tone={sprint.status === 'active' ? 'info' : 'neutral'}>
            {t(`clockworkRedesign.sprintStatus.${sprint.status}`)}
          </span>
        </button>
      ))}
    </div>
  );
}
