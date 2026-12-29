import React from 'react';
import Add from '@/components/icons/material/Add';
import ChevronLeft from '@/components/icons/material/ChevronLeft';
import ChevronRight from '@/components/icons/material/ChevronRight';
import FilterList from '@/components/icons/material/FilterList';
import Refresh from '@/components/icons/material/Refresh';
import Search from '@/components/icons/material/Search';
import Close from '@/components/icons/material/Close';
import { PageHeader } from '@/components/layout/EnterpriseShell';
import { WorkspaceButton } from '@/components/ui/WorkspaceUI';
import type { CalendarTab, CalendarViewMode } from '../types';
import { codeLabel, type CalendarCopy } from '../utils/copy';
import type { FilterChip, PlannerFilterKey, PlannerFilters } from '../utils/plannerFilters';

type Props = {
  theme?: 'light' | 'dark';
  copy: CalendarCopy;
  productName: string;
  rangeLabel: string;
  view: CalendarViewMode;
  tab: CalendarTab;
  invitationCount?: number;
  setView: (view: CalendarViewMode) => void;
  setTab: (tab: CalendarTab) => void;
  denied?: boolean;
  dateHeading?: React.Ref<HTMLHeadingElement>;
  onPrevious: () => void;
  onNext: () => void;
  onToday: () => void;
  onCreate: () => void;
  onRefresh: () => void;
  search: string;
  setSearch: (value: string) => void;
  filters: PlannerFilters;
  setFilters: React.Dispatch<React.SetStateAction<PlannerFilters>>;
  statuses: string[];
  priorities: string[];
  eventTypes: string[];
  chips: FilterChip[];
  onRemoveChip: (key: PlannerFilterKey) => void;
  onClear: () => void;
};
export default function CalendarToolbar(props: Props) {
  const {
    copy,
    productName,
    rangeLabel,
    view,
    tab,
    setView,
    setTab,
    onPrevious,
    onNext,
    onToday,
    onCreate,
    onRefresh,
    search,
    setSearch,
    filters,
    setFilters,
    chips,
    onRemoveChip,
    onClear,
  } = props;
  const [expanded, setExpanded] = React.useState(false);
  return (
    <div className="calendar-workspace-toolbar">
      <PageHeader
        theme={props.theme ?? 'light'}
        flush
        title={copy.title}
        breadcrumb={[productName, copy.title]}
        className="mb-3"
        actions={
          <WorkspaceButton
            type="button"
            theme={props.theme ?? 'light'}
            variant="primary"
            className="calendar-create-action"
            disabled={props.denied}
            onClick={onCreate}
          >
            <Add fontSize="small" />
            {copy.createEvent}
          </WorkspaceButton>
        }
      />
      {tab === 'calendar' && (
        <div className="calendar-toolbar-controls">
          <h2 ref={props.dateHeading} tabIndex={-1} aria-live="polite" className="calendar-period">
            {rangeLabel}
          </h2>
          <div className="calendar-view-switch" role="group" aria-label={copy.viewName}>
            {(['month', 'week', 'day', 'agenda'] as const).map(mode => (
              <button type="button" aria-pressed={mode === view} key={mode} onClick={() => setView(mode)}>
                {copy[mode]}
              </button>
            ))}
          </div>
          <div className="calendar-date-navigation">
            <button type="button" className="calendar-button" onClick={onToday}>
              {copy.today}
            </button>
            <button
              type="button"
              className="calendar-button calendar-icon-button"
              aria-label={copy.previous}
              onClick={onPrevious}
            >
              <ChevronLeft />
            </button>
            <button
              type="button"
              className="calendar-button calendar-icon-button"
              aria-label={copy.next}
              onClick={onNext}
            >
              <ChevronRight />
            </button>
          </div>
        </div>
      )}
      <div className="calendar-toolbar-context">
        <div className="calendar-mode-switch">
          {(['calendar', 'invitations'] as const).map(mode => (
            <button key={mode} type="button" aria-pressed={tab === mode} onClick={() => setTab(mode)}>
              {mode === 'calendar' ? copy.myCalendar : copy.invitations}
              {mode === 'invitations' && !!props.invitationCount && (
                <span className="calendar-count">{props.invitationCount}</span>
              )}
            </button>
          ))}
        </div>
        <div className="calendar-search-actions">
          <label className="calendar-quick-search">
            <Search fontSize="small" />
            <input
              type="search"
              aria-label={copy.searchFilterLabel || copy.search}
              value={search}
              placeholder={copy.search}
              onChange={event => setSearch(event.target.value)}
            />
          </label>
          <button
            type="button"
            className="calendar-button"
            aria-expanded={expanded}
            aria-controls="calendar-filter-panel"
            onClick={() => setExpanded(value => !value)}
          >
            <FilterList fontSize="small" />
            {copy.filters}
            {chips.length > 0 && <span className="calendar-count">{chips.length}</span>}
          </button>
          <button
            type="button"
            className="calendar-button calendar-icon-button"
            aria-label={copy.refresh}
            title={copy.refresh}
            onClick={onRefresh}
          >
            <Refresh fontSize="small" />
          </button>
        </div>
      </div>
      {expanded && (
        <div id="calendar-filter-panel" className="calendar-filter-panel">
          {(['status', 'priority', 'eventType'] as const).map(field => (
            <label key={field}>
              <span>{copy[field]}</span>
              <select
                value={filters[field]}
                onChange={event => setFilters(current => ({ ...current, [field]: event.target.value }))}
              >
                <option value="">{copy.all}</option>
                {(field === 'status' ? props.statuses : field === 'priority' ? props.priorities : props.eventTypes).map(
                  value => (
                    <option key={value} value={value}>
                      {codeLabel(copy, field, value)}
                    </option>
                  ),
                )}
              </select>
            </label>
          ))}
          <div className="calendar-source-filters">
            {(
              [
                ['includeMyEvents', copy.myEvents],
                ['includeAssignedTasks', copy.assignedTasks],
                ['includeDepartmentEvents', copy.departmentEvents],
              ] as const
            ).map(([key, label]) => (
              <label key={key}>
                <input
                  type="checkbox"
                  checked={filters[key]}
                  onChange={event => setFilters(current => ({ ...current, [key]: event.target.checked }))}
                />
                {label}
              </label>
            ))}
          </div>
        </div>
      )}
      {chips.length > 0 && (
        <div className="calendar-active-filters">
          {chips.map(chip => (
            <button
              type="button"
              key={chip.key}
              aria-label={`${chip.label} · ${copy.clearSelection}`}
              onClick={() => onRemoveChip(chip.key)}
            >
              {chip.label}
              <Close sx={{ fontSize: 14 }} />
            </button>
          ))}
          <button type="button" className="calendar-link" onClick={onClear}>
            {copy.clearAll}
          </button>
        </div>
      )}
    </div>
  );
}
