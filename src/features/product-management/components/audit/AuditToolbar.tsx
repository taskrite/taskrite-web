import React from 'react';
import { tr as turkishDates } from 'date-fns/locale/tr';
import { DateInput, parseDateOnly } from '@/components/ui/DatePicker';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { labelAction, labelEntity, labelSeverity, type AuditLogCopy } from '../../utils/auditLogCopy';
import { SEVERITIES, type ActiveAuditFilter, type AuditFilters } from '../../utils/auditLogFilters';
import { AuditIcon } from './AuditIcon';

type Theme = 'light' | 'dark';

export function AuditToolbar({
  filters,
  onChange,
  actionOptions,
  entityOptions,
  activeFilters,
  onClear,
  loading,
  onRefresh,
  copy,
  theme,
}: {
  filters: AuditFilters;
  onChange: (changes: Partial<AuditFilters>) => void;
  actionOptions: string[];
  entityOptions: string[];
  activeFilters: ActiveAuditFilter[];
  onClear: () => void;
  loading: boolean;
  onRefresh: () => void;
  copy: AuditLogCopy;
  theme: Theme;
}) {
  const workspace = getWorkspaceStyles(theme);

  return (
    <div className={`rounded-[18px] border p-3 ${workspace.toolbar}`}>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,11rem),1fr))] items-end gap-2">
        <label className="relative block">
          <span className="sr-only">{copy.searchAuditEvents}</span>
          <AuditIcon
            name="search"
            className={`pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 ${workspace.textMuted}`}
          />
          <input
            value={filters.search}
            onChange={event => onChange({ search: event.target.value })}
            placeholder={copy.searchAuditEvents}
            className={`min-h-10 w-full rounded-xl border py-2 pl-9 pr-3 text-sm leading-tight outline-none transition ${workspace.input}`}
          />
        </label>
        <FilterSelect
          value={filters.action}
          onChange={value => onChange({ action: value })}
          options={actionOptions}
          emptyLabel={copy.allActions}
          className={workspace.input}
          labelFormatter={value => labelAction(value, copy)}
          ariaLabel={copy.action}
        />
        <FilterSelect
          value={filters.entityType}
          onChange={value => onChange({ entityType: value })}
          options={entityOptions}
          emptyLabel={copy.allEntities}
          className={workspace.input}
          labelFormatter={value => labelEntity(value, copy)}
          ariaLabel={copy.entity}
        />
        <FilterSelect
          value={filters.severity}
          onChange={value => onChange({ severity: value })}
          options={SEVERITIES}
          emptyLabel={copy.allSeverity}
          className={workspace.input}
          labelFormatter={value => labelSeverity(value, copy)}
          ariaLabel={copy.severity}
        />
        <FilterSelect
          value={filters.isSuccess}
          onChange={value => onChange({ isSuccess: value })}
          options={['true', 'false']}
          emptyLabel={copy.allResults}
          className={workspace.input}
          labelFormatter={value => (value === 'true' ? copy.success : copy.failed)}
          ariaLabel={copy.result}
        />
        <DateField
          label={copy.from}
          value={filters.dateFrom}
          onChange={value => onChange({ dateFrom: value })}
          maxDate={parseDateOnly(filters.dateTo) ?? undefined}
          copy={copy}
          theme={theme}
        />
        <DateField
          label={copy.to}
          value={filters.dateTo}
          onChange={value => onChange({ dateTo: value })}
          minDate={parseDateOnly(filters.dateFrom) ?? undefined}
          copy={copy}
          theme={theme}
        />
        <select
          value={filters.sortDirection}
          onChange={event => onChange({ sortDirection: event.target.value as 'desc' | 'asc' })}
          aria-label={copy.sort}
          className={`min-h-10 w-full min-w-0 rounded-xl border px-3 py-2 text-sm leading-tight outline-none transition ${workspace.input}`}
        >
          <option value="desc">{copy.newest}</option>
          <option value="asc">{copy.oldest}</option>
        </select>
        <button
          type="button"
          onClick={onRefresh}
          aria-label={copy.refresh}
          disabled={loading}
          className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border px-3 py-2 text-sm font-semibold leading-tight transition disabled:opacity-50 ${workspace.buttonSecondary}`}
        >
          <AuditIcon name="refresh" className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          <span>{copy.refresh}</span>
        </button>
      </div>

      {activeFilters.length > 0 ? (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {activeFilters.map(filter => (
            <button
              key={filter.key}
              type="button"
              aria-label={`${copy.clearFilters} – ${filter.label}`}
              onClick={() => onChange({ [filter.key]: '' })}
              className={`inline-flex max-w-full items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${workspace.badge}`}
            >
              <span className="min-w-0 break-words text-left">{filter.label}</span>
              <AuditIcon name="x" className="h-3.5 w-3.5 shrink-0" />
            </button>
          ))}
          <button
            type="button"
            onClick={onClear}
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${workspace.buttonGhost}`}
          >
            <AuditIcon name="x" className="h-3.5 w-3.5" />
            {copy.clearFilters}
          </button>
        </div>
      ) : null}
    </div>
  );
}

function FilterSelect({
  value,
  onChange,
  options,
  emptyLabel,
  className,
  labelFormatter,
  ariaLabel,
}: {
  value: string;
  onChange: (value: string) => void;
  options: string[];
  emptyLabel: string;
  className: string;
  labelFormatter: (value: string) => string;
  ariaLabel: string;
}) {
  return (
    <select
      value={value}
      onChange={event => onChange(event.target.value)}
      aria-label={ariaLabel}
      className={`min-h-10 w-full min-w-0 rounded-xl border px-3 py-2 text-sm leading-tight outline-none transition ${className}`}
    >
      <option value="">{emptyLabel}</option>
      {options.map(option => (
        <option key={option} value={option}>
          {labelFormatter(option)}
        </option>
      ))}
    </select>
  );
}

function DateField({
  label,
  copy,
  theme,
  ...date
}: Pick<React.ComponentProps<typeof DateInput>, 'value' | 'onChange' | 'minDate' | 'maxDate'> & {
  label: string;
  copy: AuditLogCopy;
  theme: Theme;
}) {
  const id = React.useId();
  const workspace = getWorkspaceStyles(theme);
  return (
    <div className="grid min-w-0 gap-1">
      <label htmlFor={id} className={`text-xs font-semibold ${workspace.textMuted}`}>
        {label}
      </label>
      <DateInput
        {...date}
        id={id}
        aria-label={label}
        aria-describedby={`${id}-hint`}
        calendarButtonLabel={copy.locale === 'tr' ? `${label} takvimini aç` : `Open ${label.toLowerCase()} calendar`}
        locale={copy.locale === 'tr' ? turkishDates : undefined}
        showLeadingIcon={false}
        isClearable
        className={`min-w-0 !rounded-xl !pl-3 !pr-10 ${workspace.input}`}
      />
      <span id={`${id}-hint`} className="sr-only">
        {copy.dateHint}
      </span>
    </div>
  );
}
