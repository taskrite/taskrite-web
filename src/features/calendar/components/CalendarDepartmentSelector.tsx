import { translateFor } from '@/i18n';
import React from 'react';
import { fetchCalendarDepartments } from '../api/calendarApi';
export default function CalendarDepartmentSelector({
  productId,
  value,
  onChange,
  tr,
}: {
  productId: number;
  value: number | null | undefined;
  onChange: (id: number | null) => void;
  tr: boolean;
}) {
  const [search, setSearch] = React.useState('');
  const [items, setItems] = React.useState<Array<{ id: number; name: string }>>([]);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState(false);
  React.useEffect(() => {
    let active = true;
    setLoading(true);
    const timeout = window.setTimeout(() => {
      fetchCalendarDepartments(productId, search)
        .then(data => {
          if (active) {
            setItems(data);
            setError(false);
          }
        })
        .catch(() => {
          if (active) setError(true);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 250);
    return () => {
      active = false;
      window.clearTimeout(timeout);
    };
  }, [productId, search]);
  return (
    <div className="calendar-department-selector">
      <label>
        <span>{translateFor(tr, 'ui.calendarDepartmentSelector.searchDepartments')}</span>
        <input
          type="search"
          value={search}
          onChange={event => setSearch(event.target.value)}
          placeholder={translateFor(tr, 'ui.calendarDepartmentSelector.departmentName')}
        />
      </label>
      <label>
        <span>{translateFor(tr, 'ui.calendarDepartmentSelector.targetDepartment')}</span>
        <select
          value={value || ''}
          aria-busy={loading}
          onChange={event => onChange(event.target.value ? Number(event.target.value) : null)}
        >
          <option value="">
            {loading
              ? translateFor(tr, 'ui.calendarDepartmentSelector.loading')
              : translateFor(tr, 'ui.calendarDepartmentSelector.selectDepartment')}
          </option>
          {value && !items.some(item => item.id === value) && (
            <option value={value}>
              {translateFor(tr, 'ui.calendarDepartmentSelector.currentlySelectedDepartment')}
            </option>
          )}
          {items.map(item => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
      </label>
      {error && <p role="alert">{translateFor(tr, 'ui.calendarDepartmentSelector.departmentsCouldNotLoaded')}</p>}
    </div>
  );
}
