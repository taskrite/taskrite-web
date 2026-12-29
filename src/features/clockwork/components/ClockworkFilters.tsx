import React from 'react';
import { useI18n } from '@/context/LanguageContext';
import type { ClockworkTab, FormatDate, ThemeMode } from '../types';
import { endOfLocaleWeek } from '../utils/dateTime';
import { weekNumberOf } from '../utils/periodMode';
import type { ClockworkCategoryOption, ClockworkUserFilterOption } from '../utils/presentation';
import { ALL, type ClockworkFilters } from '../utils/urlState';
import { FilterIcon, SearchIcon } from './ClockworkIcons';
import { PeriodNav } from './PeriodNav';
import { PeriodPicker } from './PeriodPicker';

/** Period and filters above every tab, with a removable chip per active filter. */
export function ClockworkFilterToolbar({
  theme,
  locale,
  activeTab,
  productId,
  startDate,
  endDate,
  weekStart,
  searchTerm,
  filterProject,
  filterCategory,
  filterUserId,
  projectOptions,
  categories,
  userOptions,
  resultCount,
  hasActiveFilters,
  formatDate,
  onRange,
  onPreviousWeek,
  onCurrentWeek,
  onNextWeek,
  onSearch,
  onProject,
  onCategory,
  onUser,
  onReset,
}: {
  theme: ThemeMode;
  locale: string;
  activeTab: ClockworkTab;
  productId?: number | null;
  startDate: Date;
  endDate: Date;
  weekStart: Date;
  searchTerm: string;
  filterProject: string;
  filterCategory: ClockworkFilters['category'];
  filterUserId: string;
  projectOptions: string[];
  categories: ClockworkCategoryOption[];
  userOptions: ClockworkUserFilterOption[];
  resultCount?: number;
  hasActiveFilters: boolean;
  formatDate: FormatDate;
  onRange: (start: Date, end: Date) => void;
  onPreviousWeek: () => void;
  onCurrentWeek: () => void;
  onNextWeek: () => void;
  onSearch: (value: string) => void;
  onProject: (value: string) => void;
  onCategory: (value: ClockworkFilters['category']) => void;
  onUser: (value: string) => void;
  onReset: () => void;
}) {
  const { t } = useI18n();
  const isTimesheet = activeTab === 'timesheets';
  const [filtersOpen, setFiltersOpen] = React.useState(false);
  const filtersId = React.useId();
  const activeFilterCount = [
    filterProject !== ALL,
    filterCategory !== ALL,
    filterUserId !== ALL,
    searchTerm.trim() !== '',
  ].filter(Boolean).length;
  // An empty label means the filter is off, or names something that is not in the lists (yet).
  const chips = [
    { label: searchTerm.trim(), clear: () => onSearch('') },
    { label: filterProject === ALL ? '' : filterProject, clear: () => onProject(ALL) },
    {
      label: categories.find(category => category.value === filterCategory)?.label ?? '',
      clear: () => onCategory(ALL),
    },
    {
      label: userOptions.find(option => String(option.userId) === filterUserId)?.name ?? '',
      clear: () => onUser(ALL),
    },
  ];

  return (
    <section aria-label={t('clockworkWave.filters')} className="cw-toolbar">
      <div className="cw-toolbar-row">
        <PeriodPicker
          theme={theme}
          locale={locale}
          productId={productId}
          startDate={startDate}
          endDate={endDate}
          hidden={isTimesheet}
          formatDate={formatDate}
          onRange={onRange}
        />
        {isTimesheet ? (
          <>
            <div className="cw-period">
              <PeriodNav
                labels={{ previous: 'clockworkRedesign.previousWeek', next: 'clockworkRedesign.nextWeek' }}
                onShift={direction => (direction < 0 ? onPreviousWeek() : onNextWeek())}
              >
                <span className="cw-period-label" aria-live="polite">
                  <strong>
                    {`${formatDate(weekStart, { month: 'short', day: 'numeric' })} – ${formatDate(endOfLocaleWeek(weekStart, locale), { month: 'short', day: 'numeric', year: 'numeric' })}`}
                  </strong>
                  <span>{t('clockworkRedesign.weekNumber', { week: weekNumberOf(weekStart) })}</span>
                </span>
              </PeriodNav>
            </div>
            <button type="button" className="cw-link-btn" onClick={onCurrentWeek}>
              {t('clockworkRedesign.thisWeek')}
            </button>
          </>
        ) : null}

        {/* Phones keep the period on screen and fold the filters behind one button, as in the mobile design. */}
        <button
          type="button"
          className="cw-filters-toggle cw-small-btn"
          aria-expanded={filtersOpen}
          aria-controls={filtersId}
          onClick={() => setFiltersOpen(open => !open)}
        >
          <FilterIcon />
          {t('clockworkRedesign.filters')}
          {activeFilterCount > 0 ? <strong>{activeFilterCount}</strong> : null}
        </button>
        <span aria-hidden="true" className="cw-toolbar-divider" />
        <div id={filtersId} className="cw-toolbar-filters" data-open={filtersOpen || undefined}>
          <label className="cw-filter">
            <span>{t('clockworkWave.project')}:</span>
            <select value={filterProject} onChange={event => onProject(event.target.value)}>
              <option value={ALL}>{t('clockworkRedesign.all')}</option>
              {projectOptions.map(project => (
                <option key={project} value={project}>
                  {project}
                </option>
              ))}
            </select>
          </label>
          <label className="cw-filter">
            <span>{t('clockwork.ui.category')}:</span>
            <select
              value={filterCategory}
              onChange={event => onCategory(event.target.value as ClockworkFilters['category'])}
            >
              <option value={ALL}>{t('clockworkRedesign.all')}</option>
              {categories.map(category => (
                <option key={category.value} value={category.value}>
                  {category.label}
                </option>
              ))}
            </select>
          </label>
          {userOptions.length > 0 ? (
            <label className="cw-filter">
              <span>{t('clockwork.ui.member')}:</span>
              <select value={filterUserId} onChange={event => onUser(event.target.value)}>
                <option value={ALL}>{t('clockworkRedesign.all')}</option>
                {userOptions.map(option => (
                  <option key={option.userId} value={option.userId}>
                    {option.name}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          <label className="cw-search">
            <SearchIcon />
            <input
              type="search"
              aria-label={t('clockwork.ui.searchWorklogs')}
              value={searchTerm}
              onChange={event => onSearch(event.target.value)}
              placeholder={t('clockworkRedesign.searchPlaceholder')}
            />
          </label>
          {hasActiveFilters ? (
            <button type="button" className="cw-link-btn" onClick={onReset}>
              {t('clockwork.ui.reset')}
            </button>
          ) : null}
        </div>
      </div>
      {(chips.some(chip => chip.label) || resultCount !== undefined) && (
        <div className="cw-toolbar-chips">
          {chips.map(
            (chip, index) =>
              chip.label && (
                <button
                  key={index}
                  type="button"
                  className="enterprise-filter-chip"
                  aria-label={t('clockworkWave.removeFilter', { label: chip.label })}
                  onClick={chip.clear}
                >
                  {chip.label} <span aria-hidden="true">×</span>
                </button>
              ),
          )}
          <span role="status" className="cw-toolbar-count">
            {resultCount !== undefined && t('clockworkWave.results', { count: resultCount.toLocaleString(locale) })}
          </span>
        </div>
      )}
    </section>
  );
}
